import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { SpriteItem } from '../types';

interface SpriteCanvasProps {
  width: number;
  height: number;
  items: SpriteItem[];
  showOutlines: boolean;
  padding: number;
  backgroundColor: string;
  onImportImages: () => void;
}

export interface SpriteCanvasHandle {
  getCanvas: () => HTMLCanvasElement | null;
}

const SpriteCanvas = forwardRef<SpriteCanvasHandle, SpriteCanvasProps>(({ width, height, items, showOutlines, padding, backgroundColor, onImportImages }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useImperativeHandle(ref, () => ({
    getCanvas: () => canvasRef.current
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear the canvas completely (Transparent)
    ctx.clearRect(0, 0, width, height);
    
    // Only draw background if it is NOT transparent (e.g. user selected a specific color)
    if (backgroundColor !== 'transparent') {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, width, height);
    }

    // Draw Sprites
    items.forEach(item => {
      // Draw Image
      ctx.drawImage(item.image, item.x, item.y, item.width, item.height);

      // Draw Outlines (Debug) - only stroke, no fill to preserve visibility
      if (showOutlines) {
        ctx.strokeStyle = '#38bdf8'; // Sky blue
        ctx.lineWidth = 1;
        ctx.strokeRect(item.x, item.y, item.width, item.height);
        
        ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.font = '10px sans-serif';
        ctx.fillText(item.name, item.x + 2, item.y + 12);
      }
    });

  }, [width, height, items, showOutlines, backgroundColor]);

  // CSS for Checkerboard pattern
  const checkerboardStyle = {
    backgroundImage: `
      linear-gradient(45deg, #1f2937 25%, transparent 25%), 
      linear-gradient(-45deg, #1f2937 25%, transparent 25%), 
      linear-gradient(45deg, transparent 75%, #1f2937 75%), 
      linear-gradient(-45deg, transparent 75%, #1f2937 75%)
    `,
    backgroundSize: '20px 20px',
    backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
    backgroundColor: '#111827' // Darker base
  };

  return (
    <div className="overflow-auto border border-gray-700 rounded-lg shadow-xl bg-gray-900 flex items-center justify-center relative min-h-[400px]">
       {/* 
          We apply the checkerboard pattern via style/CSS to the canvas element. 
          This ensures we see the pattern through transparent pixels, 
          BUT the pattern is NOT drawn onto the canvas context itself.
          So when we save, we get real transparency.
       */}
       <canvas 
         ref={canvasRef} 
         width={width} 
         height={height}
         className="shadow-md"
         style={{ 
           maxWidth: '100%', 
           maxHeight: '80vh', 
           display: items.length > 0 ? 'block' : 'none',
           ...(backgroundColor === 'transparent' ? checkerboardStyle : {})
         }}
       />
       {items.length === 0 && (
         <div 
           onClick={onImportImages}
           className="absolute inset-4 border-2 border-dashed border-gray-600 hover:border-blue-500 hover:bg-gray-800/50 rounded-xl flex flex-col items-center justify-center text-gray-500 hover:text-blue-400 cursor-pointer transition-all gap-4"
         >
           <svg className="w-16 h-16 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
           <div className="text-center">
             <p className="text-lg font-medium">点击上传或拖拽图片到此处</p>
             <p className="text-sm opacity-60">支持 PNG, JPG, WEBP</p>
           </div>
         </div>
       )}
    </div>
  );
});

export default SpriteCanvas;