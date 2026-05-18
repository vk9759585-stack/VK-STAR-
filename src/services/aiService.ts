import { GoogleGenAI, Type } from "@google/genai";
import { MenuItem, OrderItem } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const suggestionCache = new Map<string, string[]>();
let lastErrorTime = 0;
const BACKOFF_MS = 60000; // 1 minute backoff on 429

export async function getMenuSuggestions(currentItems: OrderItem[], fullMenu: MenuItem[]): Promise<string[]> {
  // Create a stable key for the current order
  const cacheKey = currentItems.map(i => `${i.menuItemId}:${i.quantity}`).sort().join('|');
  
  if (suggestionCache.has(cacheKey)) {
    return suggestionCache.get(cacheKey)!;
  }

  // Check for backoff
  if (Date.now() - lastErrorTime < BACKOFF_MS) {
    console.log("AI Suggestion: Cooling down after previous quota error.");
    return [];
  }

  const orderDescription = currentItems.length > 0 
    ? currentItems.map(i => `${i.quantity}x ${i.name}`).join(", ")
    : "Empty order (just started)";
  const menuDescription = fullMenu.map(m => `${m.name} (${m.category}): ${m.description}`).join("\n");

  try {
    const prompt = currentItems.length > 0
      ? `Based on the current order (${orderDescription}), suggest 3 items from the menu that would pair well or are popular upsells.`
      : `The customer hasn't ordered anything yet. Suggest 3 popular "Starter" or "Signature" items from the menu to get them started.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        You are an expert restaurant sommelier and waiter. 
        
        Full Menu:
        ${menuDescription}
        
        ${prompt}
        Return only a JSON array of the exact item names.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    const suggestedNames = JSON.parse(response.text || "[]") as string[];
    // Map names back to IDs
    const suggestionIds = suggestedNames
      .map(name => fullMenu.find(m => m.name.toLowerCase() === name.toLowerCase())?.id)
      .filter((id): id is string => !!id);
    
    suggestionCache.set(cacheKey, suggestionIds);
    return suggestionIds;
  } catch (error: any) {
    if (error?.status === 'RESOURCE_EXHAUSTED' || error?.message?.includes('429')) {
      lastErrorTime = Date.now();
      console.warn("AI Suggestion: Quota exceeded. Applied 1 minute backoff.");
    } else {
      console.error("AI Suggestion error:", error);
    }
    return [];
  }
}
