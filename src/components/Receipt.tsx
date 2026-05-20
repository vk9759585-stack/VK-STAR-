import { Bill, Settings } from '../types';
import { CheckCircle2, ChevronLeft, Printer, X, FileDigit, Image as ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { toPng } from 'html-to-image';
import { QRCodeSVG } from 'qrcode.react';

interface ReceiptProps {
  key?: string | number;
  bill: Bill;
  settings?: Settings | null;
  onClose: () => void;
  isHistorical?: boolean;
}

export function Receipt({ bill, settings, onClose, isHistorical = false }: ReceiptProps) {
  const CURRENCY_SYMBOL = settings?.currency || '₹';
  const UPI_ID = settings?.upiId || 'Q892750370@ybl';
  const restaurantName = settings?.restaurantName || 'Resto Bill';
  const tagline = settings?.tagline || 'Family Restaurant';
  const address = settings?.address || 'Tarkulwa 274408';
  const footerText = settings?.footerText || `THANK YOU FOR DINING WITH ${restaurantName.toUpperCase()}`;

  const [showPrintOptions, setShowPrintOptions] = useState(false);
  const guestName = bill.customerName || '';
  const guestId = bill.customerId || '';
  
  const [showTax, setShowTax] = useState(true);
  const [showQR, setShowQR] = useState(true);
  const date = new Date(bill.paidAt || bill.createdAt).toLocaleString();
  const upiUrl = `upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(restaurantName)}&am=${bill.total.toFixed(2)}&cu=INR`;
  const isPaid = bill.status === 'paid';

  const getCommonStyles = () => `
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&family=JetBrains+Mono&display=swap');
    body { font-family: 'Inter', sans-serif; background: #fff; padding: 0; margin: 0; color: #1A1A1A; }
    .brand { font-family: 'Inter', sans-serif; font-weight: 900; font-style: italic; text-align: center; margin: 0; }
    .subbrand { font-size: 10px; color: #666; font-weight: bold; letter-spacing: 3px; text-transform: uppercase; text-align: center; margin-top: 5px; }
    .meta { display: flex; justify-content: space-between; font-size: 10px; color: #666; font-family: 'JetBrains Mono', monospace; margin: 20px 0; text-transform: uppercase; }
    .items { border-top: 2px dashed #EEE; border-bottom: 2px dashed #EEE; padding: 15px 0; margin: 15px 0; }
    .item { display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 13px; }
    .item-name { font-weight: bold; }
    .item-meta { font-size: 9px; color: #888; font-family: 'JetBrains Mono', monospace; }
    .customs { font-size: 9px; color: #666; margin-left: 15px; margin-top: 2px; }
    .total-row { display: flex; justify-content: space-between; font-weight: 900; font-size: 20px; margin: 20px 0; border-top: 1px solid #EEE; pt: 15px; }
    .footer { text-align: center; font-size: 9px; color: #F97316; font-weight: bold; text-transform: uppercase; margin-top: 30px; letter-spacing: 1px; }
    .qr-container { display: flex; flex-direction: column; align-items: center; margin-top: 30px; border-top: 1px dashed #EEE; pt: 20px; }
    .qr-label { font-size: 8px; font-weight: bold; color: #AAA; text-transform: uppercase; margin-bottom: 5px; }
    @media print {
      .no-print { display: none; }
    }
  `;

  const handlePrintThermal = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const content = `
      <html>
        <head>
          <title>Thermal Receipt - ${bill.id.slice(-8).toUpperCase()}</title>
          <style>
            ${getCommonStyles()}
            body { width: 100mm; padding: 10mm 5mm; margin: 0 auto; }
            .brand { font-size: 26px; }
          </style>
        </head>
        <body>
          <div class="brand">${restaurantName}</div>
          <div class="subbrand">${tagline}</div>
          <div style="text-align: center; font-size: 8px; color: #888; font-family: 'JetBrains Mono', monospace; margin-bottom: 15px;">
            ${address.split('\n').join('<br>')}
          </div>
          
          <div class="meta">
            <div>
              <div>#${bill.id.slice(-8).toUpperCase()}</div>
              <div>Table: ${bill.tableId.split('-')[1]}</div>
              ${guestName ? `<div>Guest: ${guestName}</div>` : ''}
              ${guestId ? `<div>Guest ID: ${guestId}</div>` : ''}
            </div>
            <div style="text-align: right">
              <div>${date}</div>
              <div>${bill.status.toUpperCase()}</div>
            </div>
          </div>

          <div class="items">
            ${bill.items.map(item => `
              <div class="item">
                <div>
                  <div class="item-name">${item.quantity}x ${item.name}</div>
                  ${item.selectedCustomizations?.length ? `<div class="customs">${item.selectedCustomizations.map(c => `+ ${c.name}`).join('<br>')}</div>` : ''}
                </div>
                <div style="font-family: 'JetBrains Mono', monospace;">
                  ${(() => {
                    let finalPrice = item.price;
                    if (item.discount && item.discount > 0) {
                      if (item.discountType === 'percentage') {
                        finalPrice = item.price * (1 - item.discount / 100);
                      } else {
                        finalPrice = Math.max(0, item.price - item.discount);
                      }
                    }
                    const customizationsTotal = item.selectedCustomizations?.reduce((s, c) => s + c.price, 0) || 0;
                    return `${CURRENCY_SYMBOL}${((finalPrice + customizationsTotal) * item.quantity).toFixed(2)}`;
                  })()}
                </div>
              </div>
            `).join('')}
          </div>

          <div style="font-size: 10px; font-family: 'JetBrains Mono', monospace; color: #666; margin-bottom: 10px;">
            <div style="display: flex; justify-content: space-between;">
              <span>Subtotal</span>
              <span>${CURRENCY_SYMBOL}${bill.subtotal.toFixed(2)}</span>
            </div>
            ${showTax ? `
            <div style="display: flex; justify-content: space-between;">
              <span>CGST (2.5%)</span>
              <span>${CURRENCY_SYMBOL}${(bill.subtotal * 0.025).toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span>SGST (2.5%)</span>
              <span>${CURRENCY_SYMBOL}${(bill.subtotal * 0.025).toFixed(2)}</span>
            </div>
            ` : ''}
          </div>

          <div class="total-row">
            <span>TOTAL</span>
            <span>${CURRENCY_SYMBOL}${bill.total.toFixed(2)}</span>
          </div>

          <div class="footer">✨ ${footerText} ✨</div>

          ${showQR ? `
          <div class="qr-container">
            <div class="qr-label">Scan to Pay UPI</div>
            <img src="https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(upiUrl)}" style="width: 80px; height: 80px;" />
            <div style="font-size: 8px; color: #CCC; margin-top: 5px;">${UPI_ID}</div>
          </div>
          ` : ''}

          <script>window.onload = () => { window.print(); window.close(); }</script>
        </body>
      </html>
    `;

    printWindow.document.write(content);
    printWindow.document.close();
    setShowPrintOptions(false);
  };

  const handlePrintA4 = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const content = `
      <html>
        <head>
          <title>A4 Invoice - ${bill.id.slice(-8).toUpperCase()}</title>
          <style>
            ${getCommonStyles()}
            body { width: 210mm; padding: 20mm; margin: 0 auto; }
            .brand { font-size: 48px; text-align: left; }
            .subbrand { text-align: left; font-size: 14px; margin-bottom: 40px; }
            .meta { font-size: 14px; margin-bottom: 40px; border-bottom: 1px solid #EEE; padding-bottom: 20px; }
            .item { font-size: 16px; margin-bottom: 20px; }
            .total-row { font-size: 32px; margin-top: 40px; }
            .footer { font-size: 14px; margin-top: 60px; text-align: left; border-top: 1px solid #EEE; padding-top: 20px; }
            .qr-container { align-items: flex-start; }
          </style>
        </head>
        <body>
          <div style="display: flex; justify-content: center; align-items: flex-start; width: 100%; margin-bottom: 20px;">
            <div style="text-align: center">
              <div class="brand">${restaurantName}</div>
              <div class="subbrand">${tagline}</div>
              <div style="font-size: 12px; color: #888; font-family: 'JetBrains Mono', monospace;">
                ${address.split('\n').join('<br>')}
              </div>
            </div>
          </div>
          
          <div class="meta">
              <div>
                <div style="font-weight: bold; color: #AAA; margin-bottom: 5px;">Bill To:</div>
                <div style="font-size: 18px; font-weight: 900;">${guestName || 'Walk-in Guest'}</div>
                ${guestId ? `<div style="font-size: 12px; color: #666;">Guest ID: ${guestId}</div>` : ''}
                <div>Table: ${bill.tableId.split('-')[1]}</div>
              </div>
            <div style="text-align: right">
              <div style="font-weight: bold; color: #AAA; margin-bottom: 5px;">Details:</div>
              <div>Invoice #: ${bill.id.slice(-8).toUpperCase()}</div>
              <div>Date: ${date}</div>
              <div>Payment: ${isPaid ? (bill.paymentMethod || 'Settled').toUpperCase() : 'PENDING'}</div>
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="text-align: left; text-transform: uppercase; font-size: 12px; color: #AAA; border-bottom: 2px solid #EEE;">
                <th style="padding: 10px 0;">Item Description</th>
                <th style="text-align: center;">Qty</th>
                <th style="text-align: right;">Price</th>
                <th style="text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${bill.items.map(item => {
                let finalPrice = item.price;
                if (item.discount && item.discount > 0) {
                  if (item.discountType === 'percentage') {
                    finalPrice = item.price * (1 - item.discount / 100);
                  } else {
                    finalPrice = Math.max(0, item.price - item.discount);
                  }
                }
                const customizationsTotal = item.selectedCustomizations?.reduce((s, c) => s + c.price, 0) || 0;
                const totalItemPrice = (finalPrice + customizationsTotal) * item.quantity;
                return `
                  <tr style="border-bottom: 1px solid #F5F5F5;">
                    <td style="padding: 20px 0;">
                      <div class="item-name" style="font-size: 16px;">${item.name}</div>
                      ${item.selectedCustomizations?.length ? `<div class="customs" style="font-size: 11px; margin-left: 0; color: #999;">${item.selectedCustomizations.map(c => `• ${c.name}`).join(', ')}</div>` : ''}
                      ${item.discount && item.discount > 0 ? `<div style="font-size: 10px; color: #16a34a; font-weight: bold; margin-top: 2px;">DISCOUNT: ${item.discountType === 'percentage' ? `${item.discount}%` : `${CURRENCY_SYMBOL}${item.discount}`} OFF</div>` : ''}
                    </td>
                    <td style="text-align: center; font-family: 'JetBrains Mono', monospace;">${item.quantity}</td>
                    <td style="text-align: right; font-family: 'JetBrains Mono', monospace;">
                      ${item.discount && item.discount > 0 ? `<span style="text-decoration: line-through; color: #AAA; font-size: 12px; margin-right: 5px;">${CURRENCY_SYMBOL}${item.price.toFixed(2)}</span>` : ''}
                      ${CURRENCY_SYMBOL}${finalPrice.toFixed(2)}
                    </td>
                    <td style="text-align: right; font-family: 'JetBrains Mono', monospace; font-weight: bold;">${CURRENCY_SYMBOL}${totalItemPrice.toFixed(2)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>

          <div style="margin-left: auto; width: 300px; margin-top: 30px;">
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: #888; margin-bottom: 5px;">
              <span>Subtotal</span>
              <span>${CURRENCY_SYMBOL}${bill.subtotal.toFixed(2)}</span>
            </div>
            ${showTax ? `
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: #888; margin-bottom: 5px;">
              <span>CGST (2.5%)</span>
              <span>${CURRENCY_SYMBOL}${(bill.subtotal * 0.025).toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: #888; margin-bottom: 10px;">
              <span>SGST (2.5%)</span>
              <span>${CURRENCY_SYMBOL}${(bill.subtotal * 0.025).toFixed(2)}</span>
            </div>
            ` : ''}
            <div class="total-row" style="margin: 0; border-top: 2px solid #F97316; padding-top: 15px;">
              <span>TOTAL</span>
              <span>${CURRENCY_SYMBOL}${bill.total.toFixed(2)}</span>
            </div>
          </div>

          ${showQR ? `
          <div class="qr-container">
            <div class="qr-label">Payment Information</div>
            <div style="display: flex; align-items: center; gap: 20px;">
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiUrl)}" style="width: 100px; height: 100px;" />
              <div>
                <p style="margin: 0; font-weight: bold; color: #666;">Scan to pay via UPI</p>
                <p style="margin: 5px 0 0; font-family: 'JetBrains Mono', monospace; color: #AAA;">${UPI_ID}</p>
              </div>
            </div>
          </div>
          ` : ''}

          <div class="footer">
            <p style="font-weight: 900; color: #F97316; letter-spacing: 0.1em;">✨ ${footerText} ✨</p>
            <p style="color: #CCC; font-size: 10px;">This is a computer generated invoice and does not require a physical signature.</p>
          </div>

          <script>window.onload = () => { window.print(); window.close(); }</script>
        </body>
      </html>
    `;

    printWindow.document.write(content);
    printWindow.document.close();
    setShowPrintOptions(false);
  };

  const handleShareImage = async () => {
    const el = document.getElementById('printable-receipt');
    if (!el) return;

    try {
      // Capture the element with a fixed width for consistent "bill size" output
      const dataUrl = await toPng(el, {
        cacheBust: true,
        backgroundColor: '#ffffff',
        pixelRatio: 2, // Higher quality
        width: 384, // 4 inches at 96dpi
      });
      
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `Receipt_${bill.id.slice(-8).toUpperCase()}.png`, { type: 'image/png' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${restaurantName} Receipt`,
          });
        } catch (err: any) {
          if (err.name !== 'AbortError') {
            console.error('Share failed:', err);
          }
        }
      } else {
        const link = document.createElement('a');
        link.download = `Receipt_${bill.id.slice(-8).toUpperCase()}.png`;
        link.href = dataUrl;
        link.click();
      }
    } catch (err) {
      console.error('Failed to capture image:', err);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1A1A]/90 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="bg-white w-full max-w-[384px] rounded-[2rem] overflow-hidden shadow-2xl relative my-auto no-print">
        <div id="printable-receipt" className="bg-white">
          <div className="p-8 pb-5 bill-paper border-none relative">
            {/* Overlay buttons for the mobile/UI view */}
            <div className="absolute top-4 left-4 flex gap-2 no-print z-10">
              <button 
                onClick={onClose}
                className="p-2 bg-gray-100/80 hover:bg-gray-200 rounded-full transition-all text-gray-500 backdrop-blur-sm"
              >
                <ChevronLeft size={18} />
              </button>
            </div>
            <div className="absolute top-4 right-4 flex gap-2 no-print z-10">
              <button 
                onClick={handleShareImage}
                className="p-2 bg-orange-100/80 hover:bg-orange-200 rounded-full transition-all text-orange-600 backdrop-blur-sm"
              >
                <ImageIcon size={18} />
              </button>
            </div>

            <div className="text-center mb-6 pt-10">
              <h1 className="font-display font-black text-2xl italic mb-0.5">{restaurantName}</h1>
              <p className="text-[10px] text-gray-400 font-bold tracking-[0.3em] uppercase mb-2">{tagline}</p>
              <div className="text-[8px] text-gray-400 font-mono uppercase leading-tight whitespace-pre-line">
                {address}
              </div>
            </div>

            <div className="flex justify-between text-[10px] font-mono text-gray-500 uppercase mb-4">
              <div>
                <p>ID: {bill.id.slice(-8).toUpperCase()}</p>
                <p>Table: {bill.tableId.split('-')[1]}</p>
                {guestName && <p className="truncate max-w-[150px]">Guest: {guestName}</p>}
                {guestId && <p className="truncate max-w-[150px]">Guest ID: {guestId}</p>}
              </div>
              <div className="text-right">
                <p>{new Date(bill.paidAt || bill.createdAt).toLocaleDateString()}</p>
                <p>{new Date(bill.paidAt || bill.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
              </div>
            </div>

            <div className="border-y-2 border-dashed border-gray-100 py-4 my-4 space-y-4 max-h-[250px] overflow-y-auto pr-2 scrollbar-none">
              {bill.items.map((item) => (
                <div key={item.id} className="flex justify-between items-start text-sm">
                  <div className="flex gap-3">
                    <span className="font-mono text-gray-400 text-xs mt-0.5">{item.quantity}x</span>
                    <div>
                      <p className="font-bold text-[#1A1A1A] leading-none mb-1">{item.name}</p>
                      {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-1">
                          {item.selectedCustomizations.map(opt => (
                            <span key={opt.id} className="text-[9px] font-bold text-gray-400 tracking-tighter uppercase">
                              + {opt.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-mono font-bold text-xs">
                      {CURRENCY_SYMBOL}{(() => {
                        let finalPrice = item.price;
                        if (item.discount && item.discount > 0) {
                          if (item.discountType === 'percentage') {
                            finalPrice = item.price * (1 - item.discount / 100);
                          } else {
                            finalPrice = Math.max(0, item.price - item.discount);
                          }
                        }
                        const customizationsTotal = item.selectedCustomizations?.reduce((s, c) => s + c.price, 0) || 0;
                        return ((finalPrice + customizationsTotal) * item.quantity).toFixed(2);
                      })()}
                    </span>
                    {item.discount && item.discount > 0 && (
                      <span className="text-[8px] font-bold text-green-600 uppercase tracking-tighter">
                        Saved {item.discountType === 'percentage' ? `${item.discount}%` : `${CURRENCY_SYMBOL}${item.discount}`}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 mb-6">
              <div className="flex justify-between text-[10px] font-mono text-gray-400">
                <span>SUBTOTAL</span>
                <span>{CURRENCY_SYMBOL}{bill.subtotal.toFixed(2)}</span>
              </div>
              {showTax && (
                <>
                  <div className="flex justify-between text-[10px] font-mono text-gray-400">
                    <span>CGST (2.5%)</span>
                    <span>{CURRENCY_SYMBOL}{(bill.subtotal * 0.025).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-gray-400">
                    <span>SGST (2.5%)</span>
                    <span>{CURRENCY_SYMBOL}{(bill.subtotal * 0.025).toFixed(2)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-gray-100 mt-2">
                <span className="font-display font-bold text-[#1A1A1A] text-sm uppercase tracking-wider">Total Amount</span>
                <span className="font-display font-black text-xl text-orange-600">
                  {CURRENCY_SYMBOL}{bill.total.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="text-center space-y-4">
              <p className="text-[11px] text-orange-600 font-black uppercase tracking-[0.2em] mt-6 flex items-center justify-center gap-2">
                <span className="opacity-50">✨</span>
                {footerText}
                <span className="opacity-50">✨</span>
              </p>
              <div className="flex justify-center gap-1 opacity-20">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="w-1 h-1 bg-orange-600 rounded-full" />
                ))}
              </div>
            </div>

            {showQR && (isPaid || !isHistorical) && (
              <div className="mt-4 pt-4 border-t border-dashed border-gray-100 flex flex-col items-center">
                <div className="bg-white p-2.5 border border-gray-100 rounded-2xl mb-2 shadow-sm">
                  <QRCodeSVG value={upiUrl} size={100} />
                </div>
                <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">
                  {bill.status === 'paid' ? 'Paid Reference' : 'Scan to Pay'}
                </p>
                <p className="text-[7px] font-mono text-gray-300">{UPI_ID}</p>
              </div>
            )}
          </div>

          {/* Improved Jagged Edge */}
          <div className="relative h-6 overflow-hidden w-full mx-auto -mt-3">
            <div className="absolute inset-0 flex justify-center">
              {[...Array(24)].map((_, i) => (
                <div 
                  key={i} 
                  className="w-8 h-8 bg-white border border-gray-50 shadow-[0_1px_2px_rgba(0,0,0,0.02)] rotate-45 -translate-y-4 flex-shrink-0"
                />
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 bg-gray-50 border-t border-gray-100 flex flex-col gap-3 no-print">
          <div className="flex gap-4 mb-2">
            <button
              onClick={() => setShowTax(!showTax)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all ${
                showTax ? 'bg-orange-50 border-orange-200 text-orange-600' : 'bg-white border-gray-100 text-gray-400'
              }`}
            >
              <FileDigit size={14} />
              {showTax ? 'Hide Tax' : 'Show Tax'}
            </button>
            <button
              onClick={() => setShowQR(!showQR)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-all ${
                showQR ? 'bg-orange-50 border-orange-200 text-orange-600' : 'bg-white border-gray-100 text-gray-400'
              }`}
            >
              <QRCodeSVG value="test" size={14} />
              {showQR ? 'Hide QR' : 'Show QR'}
            </button>
          </div>
          <button
            onClick={() => setShowPrintOptions(true)}
            className="w-full flex items-center justify-center gap-2 py-4 bg-white border border-gray-200 text-gray-500 rounded-[1.25rem] font-bold text-sm tracking-widest uppercase hover:bg-gray-50 transition-all active:scale-[0.98]"
          >
            <Printer size={18} />
            Print Receipt
          </button>
          
          <button
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-4 bg-[#1A1A1A] text-white rounded-xl font-bold text-[10px] tracking-widest uppercase active:scale-[0.98] transition-all"
          >
            <CheckCircle2 size={14} />
            Bill Done
          </button>
        </div>
      </div>
    </motion.div>
  );
}
