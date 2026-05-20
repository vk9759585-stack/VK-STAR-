import { motion, AnimatePresence } from 'motion/react';
import { Table, Settings } from '../types';
import { Users, BookOpen, QrCode as QrIcon, Sparkles, Eraser, Clock, Download, Printer, X, MonitorCheck, Smartphone } from 'lucide-react';
import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface TableCardProps {
  key?: string | number;
  table: Table;
  settings?: Settings | null;
  isActive: boolean;
  onClick: () => void;
  onClean?: () => void;
  customerName?: string;
  ownerId?: string;
}

export function TableCard({ table, settings, isActive, onClick, onClean, customerName, ownerId }: TableCardProps) {
  const restaurantName = settings?.restaurantName || 'Resto Bill';
  const isOccupied = table.status === 'occupied';
  const isCleaning = table.status === 'needs-cleaning';
  const isAvailable = table.status === 'available';
  const [showFullQR, setShowFullQR] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const tableUrl = `${window.location.origin}/?table=${table.id}${ownerId ? `&owner=${ownerId}` : ''}`;

  const toggleQR = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowFullQR(!showFullQR);
  };

  const getStatusConfig = () => {
    switch (table.status) {
      case 'occupied':
        return {
          icon: <Users size={20} className="lg:size-[24px]" />,
          bgColor: 'bg-orange-100',
          textColor: 'text-orange-600',
          badgeClass: 'bg-orange-500 text-white',
          pulseColor: 'bg-orange-400'
        };
      case 'needs-cleaning':
        return {
          icon: <Eraser size={20} className="lg:size-[24px]" />,
          bgColor: 'bg-blue-100',
          textColor: 'text-blue-600',
          badgeClass: 'bg-blue-500 text-white',
          pulseColor: 'bg-blue-400'
        };
      default:
        return {
          icon: <Sparkles size={20} className="lg:size-[24px]" />,
          bgColor: 'bg-green-100',
          textColor: 'text-green-600',
          badgeClass: 'bg-green-100 text-green-700',
          pulseColor: 'bg-green-400'
        };
    }
  };

  const config = getStatusConfig();

  return (
    <>
      <motion.div
        id={`table-card-${table.id}`}
        role="button"
        tabIndex={0}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        }}
        className={`
          relative overflow-hidden group p-4 lg:p-6 rounded-2xl lg:rounded-3xl transition-all duration-300
          flex flex-col items-center justify-center gap-2 lg:gap-4 aspect-square cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-orange-500
          ${isActive 
            ? 'ring-2 ring-orange-500 bg-white shadow-xl translate-y--1' 
            : 'bg-white shadow-sm hover:shadow-md'
          }
        `}
      >
        {/* Status Pulse Indicator */}
        <div className="absolute top-4 right-4 flex items-center justify-center">
          <div className={`w-2 h-2 rounded-full ${config.pulseColor} relative`}>
            <div className={`absolute inset-0 rounded-full ${config.pulseColor} animate-ping opacity-75`} />
          </div>
        </div>

        <button 
          onClick={toggleQR}
          className={`absolute top-2 left-2 p-1.5 rounded-lg transition-all z-10 ${showFullQR ? 'bg-orange-500 text-white' : 'bg-gray-50 text-gray-400 hover:text-orange-500 hover:bg-orange-50'}`}
          title={showFullQR ? "Hide Table QR" : "Show Table QR"}
        >
          <QrIcon size={14} />
        </button>

        <motion.div 
          initial={false}
          animate={{ 
            rotate: isCleaning ? [0, -10, 10, -10, 0] : 0 
          }}
          transition={{ 
            repeat: isCleaning ? Infinity : 0, 
            duration: 2 
          }}
          className={`
            w-10 h-10 lg:w-12 lg:h-12 rounded-xl lg:rounded-2xl flex items-center justify-center transition-colors
            ${config.bgColor} ${config.textColor}
          `}
        >
          {config.icon}
        </motion.div>
        
        <div className="text-center">
          <span className="block text-[8px] lg:text-[10px] font-bold tracking-[0.2em] text-[#8E8E8E] uppercase mb-0.5 lg:mb-1">
            TABLE
          </span>
          <span className="text-xl lg:text-3xl font-display font-bold text-[#1A1A1A]">
            {table.label}
          </span>
          {isOccupied && customerName && (
            <span className="block text-[9px] lg:text-[11px] font-bold text-orange-600 uppercase tracking-tight mt-1 truncate max-w-[120px]">
              {customerName}
            </span>
          )}
        </div>

        <div className={`
          text-[8px] lg:text-[10px] font-bold uppercase tracking-wider px-2 lg:px-3 py-0.5 lg:py-1 rounded-full flex items-center gap-1.5
          ${config.badgeClass}
        `}>
          {isCleaning && <Clock size={10} />}
          {table.status.replace('-', ' ')}
        </div>

        {table.status === 'needs-cleaning' && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClean?.();
            }}
            className="mt-2 px-3 py-1 bg-[#1A1A1A] text-white text-[8px] lg:text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-gray-800 transition-all active:scale-95 shadow-sm"
          >
            Mark Clean
          </button>
        )}

        {table.assistanceRequest && (
          <button
            onClick={async (e) => {
              e.stopPropagation();
              const { doc, updateDoc } = await import('firebase/firestore');
              const { db } = await import('../lib/firebase');
              const targetUid = ownerId || localStorage.getItem('last_owner_id');
              if (targetUid) {
                await updateDoc(doc(db, 'users', targetUid, 'tables', table.id), {
                  assistanceRequest: null,
                  assistanceClearedAt: Date.now()
                });
              }
            }}
            className="mt-2 px-3 py-1 bg-amber-500 text-white text-[8px] lg:text-[10px] font-bold uppercase tracking-widest rounded-lg hover:bg-amber-600 transition-all active:scale-95 shadow-lg shadow-amber-500/25 z-20"
          >
            Clear Alert ({table.assistanceRequest})
          </button>
        )}

        {isOccupied && !isActive && !table.assistanceRequest && (
          <div className="absolute top-8 right-2 lg:top-10 lg:right-4 text-orange-500">
            <motion.div
              animate={{ y: [0, -4, 0] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              <BookOpen size={14} />
            </motion.div>
          </div>
        )}

        {table.assistanceRequest && (
          <div className="absolute inset-0 bg-amber-500-[0.04] border-2 border-amber-400 rounded-2xl lg:rounded-3xl animate-pulse pointer-events-none flex items-center justify-center">
            <div className="absolute top-4 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-amber-500 text-white rounded-full text-[7px] font-black uppercase tracking-widest flex items-center gap-1 shadow-lg shadow-amber-500/20">
              <span className="w-1 h-1 bg-white rounded-full animate-ping" />
              🛎️ Call {table.assistanceRequest}
            </div>
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {showFullQR && (
          <div 
            key={`qr-overlay-${table.id}`}
            id={`qr-overlay-${table.id}`}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
            onClick={() => setShowFullQR(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[2.5rem] p-4 flex flex-col items-center max-w-sm w-full shadow-2xl relative"
            >
              <button 
                onClick={() => setShowFullQR(false)}
                className="absolute top-6 right-6 p-2 rounded-full bg-gray-50 text-gray-400 hover:text-orange-500 hover:bg-orange-50 transition-all z-10"
              >
                <X size={20} />
              </button>

              <div className="text-center mt-6 mb-8">
                <div className="w-16 h-16 bg-orange-100 rounded-3xl flex items-center justify-center text-orange-600 mx-auto mb-4">
                  <QrIcon size={32} />
                </div>
                <h3 className="font-display font-black text-2xl text-[#1A1A1A] italic">Table {table.label}</h3>
                <p className="text-[10px] text-gray-400 mt-1 uppercase tracking-[0.2em] font-black">Digital Ordering Terminal</p>
              </div>

              <div className="p-1.5 bg-gradient-to-br from-orange-500/20 via-orange-500/10 to-transparent rounded-[2.5rem] mb-10 shadow-[inner_0_2px_4px_rgba(0,0,0,0.05)]">
                <div ref={qrRef} className="p-8 bg-white rounded-[2.2rem] border border-white shadow-xl group relative overflow-hidden">
                  {/* Decorative background pattern */}
                  <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#f97316_1px,transparent_1px)] [background-size:20px_20px]" />
                  
                  <div className="relative z-10">
                    <QRCodeSVG 
                      value={tableUrl} 
                      size={220}
                      fgColor="#1A1A1A"
                      level="H"
                      includeMargin={false}
                    />
                  </div>
                </div>
              </div>

              <div className="w-full px-6 pb-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      const svg = qrRef.current?.querySelector('svg');
                      if (svg) {
                        const svgData = new XMLSerializer().serializeToString(svg);
                        const canvas = document.createElement("canvas");
                        const ctx = canvas.getContext("2d");
                        const img = new Image();
                        img.onload = () => {
                          const padding = 60;
                          const labelHeight = 120;
                          canvas.width = (img.width + padding * 2) * 2; // Double resolution
                          canvas.height = (img.height + padding * 2 + labelHeight) * 2;
                          
                          if (ctx) {
                            ctx.scale(2, 2);
                            ctx.fillStyle = "white";
                            ctx.fillRect(0, 0, canvas.width, canvas.height);
                            
                            // Draw nice frame
                            ctx.strokeStyle = "#f97316";
                            ctx.lineWidth = 4;
                            ctx.strokeRect(20, 20, img.width + padding * 2 - 40, img.height + padding * 2 + labelHeight - 40);

                            // Draw QR
                            ctx.drawImage(img, padding, padding);
                            
                            // Add Label
                            ctx.fillStyle = "#1A1A1A";
                            ctx.font = "italic 900 32px Inter, sans-serif";
                            ctx.textAlign = "center";
                            ctx.fillText(`TABLE ${table.label}`, (img.width + padding * 2) / 2, img.height + padding + 60);
                            
                            ctx.font = "900 14px Inter, sans-serif";
                            ctx.fillStyle = "#f97316";
                            ctx.fillText(restaurantName, (img.width + padding * 2) / 2, img.height + padding + 90);
                            
                            ctx.font = "500 10px Inter, sans-serif";
                            ctx.fillStyle = "#8E8E8E";
                            ctx.fillText("SCAN TO ORDER DIGITAL MENU", (img.width + padding * 2) / 2, padding / 2);

                            const pngFile = canvas.toDataURL("image/png", 1.0);
                            const downloadLink = document.createElement("a");
                            downloadLink.download = `table-${table.label}-qr.png`;
                            downloadLink.href = pngFile;
                            downloadLink.click();
                          }
                        };
                        img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
                      }
                    }}
                    className="py-3.5 bg-orange-50 border border-orange-100 text-orange-600 rounded-2xl font-black text-[10px] tracking-widest uppercase hover:bg-orange-100 transition-all active:scale-95 flex items-center justify-center gap-2 group"
                  >
                    <Download size={14} className="group-hover:translate-y-0.5 transition-transform" />
                    Download PNG
                  </button>
                  <button
                    onClick={() => {
                      const svg = qrRef.current?.querySelector('svg');
                      const printWindow = window.open('', '_blank');
                      if (printWindow && svg) {
                        printWindow.document.write(`
                          <!DOCTYPE html>
                          <html>
                            <head>
                              <title>Print Table ${table.label} QR</title>
                              <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;800;900&display=swap" rel="stylesheet">
                              <style>
                                body { 
                                  margin: 0; 
                                  display: flex; 
                                  align-items: center; 
                                  justify-content: center; 
                                  min-height: 100vh; 
                                  font-family: 'Inter', sans-serif;
                                  background: #f8fafc;
                                }
                                .card {
                                  background: white;
                                  width: 450px;
                                  padding: 50px;
                                  text-align: center;
                                  border-radius: 40px;
                                  box-shadow: 0 20px 50px rgba(0,0,0,0.1);
                                  border: 1px solid #e2e8f0;
                                  position: relative;
                                }
                                .header {
                                  margin-bottom: 30px;
                                }
                                .brand {
                                  color: #f97316;
                                  font-weight: 900;
                                  font-size: 14px;
                                  letter-spacing: 0.3em;
                                  margin-bottom: 8px;
                                }
                                .table-label {
                                  font-size: 64px;
                                  font-weight: 900;
                                  font-style: italic;
                                  color: #1a1a1a;
                                  margin: 0;
                                  line-height: 1;
                                }
                                .qr-container {
                                  background: #fff;
                                  padding: 30px;
                                  border: 4px solid #f97316;
                                  border-radius: 30px;
                                  display: inline-block;
                                  margin: 20px 0;
                                }
                                svg {
                                  width: 250px !important;
                                  height: 250px !important;
                                }
                                .instructions {
                                  margin-top: 30px;
                                  display: grid;
                                  grid-template-columns: repeat(3, 1fr);
                                  gap: 15px;
                                }
                                .step {
                                  font-size: 10px;
                                  color: #64748b;
                                }
                                .step-num {
                                  width: 20px;
                                  height: 20px;
                                  background: #f97316;
                                  color: white;
                                  border-radius: 50%;
                                  display: flex;
                                  align-items: center;
                                  justify-content: center;
                                  margin: 0 auto 5px;
                                  font-weight: 900;
                                }
                                .footer-text {
                                  margin-top: 40px;
                                  font-weight: 800;
                                  font-size: 18px;
                                  color: #1a1a1a;
                                  letter-spacing: 0.1em;
                                }
                                @media print {
                                  body { background: white; }
                                  .card { box-shadow: none; border: 2px solid #eee; }
                                }
                              </style>
                            </head>
                            <body>
                              <div class="card">
                                <div class="header">
                                  <div class="brand">${restaurantName}</div>
                                  <h1 class="table-label">TABLE ${table.label}</h1>
                                </div>
                                <div class="qr-container">
                                  ${svg.outerHTML}
                                </div>
                                <div class="instructions">
                                  <div class="step">
                                    <div class="step-num">1</div>
                                    <strong>SCAN</strong><br>Open Camera
                                  </div>
                                  <div class="step">
                                    <div class="step-num">2</div>
                                    <strong>ORDER</strong><br>Select items
                                  </div>
                                  <div class="step">
                                    <div class="step-num">3</div>
                                    <strong>ENJOY</strong><br>Fresh food
                                  </div>
                                </div>
                                <div class="footer-text">SCAN TO ORDER</div>
                              </div>
                              <script>
                                window.onload = () => {
                                  setTimeout(() => {
                                    window.print();
                                    window.close();
                                  }, 800);
                                };
                              </script>
                            </body>
                          </html>
                        `);
                        printWindow.document.close();
                      }
                    }}
                    className="py-3.5 bg-white border border-gray-100 text-[#1A1A1A] rounded-2xl font-black text-[10px] tracking-widest uppercase hover:bg-gray-50 transition-all active:scale-95 flex items-center justify-center gap-2 group"
                  >
                    <Printer size={14} className="group-hover:-rotate-3 transition-transform" />
                    Print Table QR
                  </button>

                </div>
                
                <button
                  onClick={() => setShowFullQR(false)}
                  className="w-full py-4.5 bg-[#1A1A1A] text-white rounded-2xl font-black text-xs tracking-[0.2em] uppercase hover:bg-gray-800 transition-all active:scale-95 shadow-xl shadow-gray-200 mt-2"
                >
                  Close Terminal
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
