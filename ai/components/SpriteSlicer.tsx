
import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { Rect } from '../types';
import { slicerService } from '../services/slicerService';

export interface SpriteSlicerHandle {
  executeSlice: () => Promise<void>;
  hasImage: boolean;
}

interface SpriteSlicerProps {
  onSliceComplete: (items: any[]) => void;
  mode: 'auto' | 'grid' | 'manual';
  gridConfig: { width: number; height: number; padding: number };
  onGridConfigChange?: (newConfig: { width: number; height: number; padding: number }) => void;
  mergeDist: number;
  minSize: number;
  // Manual Props
  manualRect: Rect | null;
  onManualRectChange: (rect: Rect) => void;
  fixedSize: boolean;
  manualSize: { w: number, h: number };
  confirmedRects?: Rect[];
}

const SpriteSlicer = forwardRef<SpriteSlicerHandle, SpriteSlicerProps>(({ 
  onSliceComplete,
  mode,
  gridConfig,
  onGridConfigChange,
  mergeDist,
  minSize,
  manualRect,
  onManualRectChange,
  fixedSize,
  manualSize,
  confirmedRects = []
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [rects, setRects] = useState<Rect[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Grid Dragging
  const [isDraggingGrid, setIsDraggingGrid] = useState(false);
  const dragStartRef = useRef<{x: number, y: number} | null>(null);
  const initialGridRef = useRef<{w: number, h: number} | null>(null);

  // Manual Dragging
  const isManualDrawingRef = useRef(false);
  const isDraggingBoxRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    executeSlice: async () => {
      if (!sourceImage) return;
      
      let targetRects = rects;
      
      if (mode === 'manual') {
        // In manual mode, slice both confirmed queue AND current rect (if valid)
        targetRects = [...confirmedRects];
        if (manualRect && manualRect.w > 0 && manualRect.h > 0) {
           targetRects.push(manualRect);
        }
        if (targetRects.length === 0) return;
      } else if (rects.length === 0) {
        return;
      }

      setIsProcessing(true);
      const name = sourceImage.alt || 'slice';
      const newItems = await slicerService.cutSprites(sourceImage, targetRects, name);
      onSliceComplete(newItems);
      setIsProcessing(false);
    },
    hasImage: !!sourceImage
  }));

  // Auto/Grid Calculations
  useEffect(() => {
    if (!sourceImage) return;
    if (mode === 'manual') return;

    const calc = async () => {
      if (mode === 'grid') {
        const newRects = slicerService.getGridRects(
          sourceImage.width, 
          sourceImage.height, 
          gridConfig.width, 
          gridConfig.height,
          gridConfig.padding
        );
        setRects(newRects);
      } else {
        const newRects = await slicerService.autoDetectSprites(sourceImage, { minSize, mergeDist });
        setRects(newRects);
      }
    };
    calc();
  }, [sourceImage, mode, gridConfig, mergeDist, minSize]);

  // Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = sourceImage.width;
    canvas.height = sourceImage.height;

    // Clear Canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sourceImage, 0, 0);

    // Determine what to draw
    const activeRects = mode === 'manual' ? (manualRect ? [manualRect] : []) : rects;

    // Draw Confirmed Rects (Manual Queue)
    if (mode === 'manual' && confirmedRects.length > 0) {
       confirmedRects.forEach((r, i) => {
          ctx.strokeStyle = '#22c55e'; // Green
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 3]);
          ctx.strokeRect(r.x, r.y, r.w, r.h);
          
          ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
          ctx.fillRect(r.x, r.y, r.w, r.h);
          
          // Number label
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(r.x, r.y - 14, 20, 14);
          ctx.fillStyle = 'white';
          ctx.font = '10px monospace';
          ctx.fillText(`${i+1}`, r.x + 2, r.y - 4);
       });
    }

    // Draw Active Rects
    activeRects.forEach((r, i) => {
       ctx.strokeStyle = mode === 'manual' ? '#3b82f6' : '#ef4444'; // Blue for manual, Red for auto
       ctx.lineWidth = 2;
       ctx.shadowColor = 'black';
       ctx.shadowBlur = 2;
       ctx.setLineDash([]);
       ctx.strokeRect(r.x, r.y, r.w, r.h);
       
       // Index labels for Auto/Grid
       if (mode !== 'manual' && (i < 50 || rects.length < 50)) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.8)';
        ctx.fillRect(r.x, r.y, 24, 14);
        ctx.fillStyle = 'white';
        ctx.font = '10px monospace';
        ctx.fillText(`${i+1}`, r.x + 2, r.y + 10);
       }

       // Visual Guides for Manual Mode
       if (mode === 'manual') {
          // 1. Center Crosshair (Dashed Cyan)
          const cx = r.x + r.w / 2;
          const cy = r.y + r.h / 2;
          
          ctx.beginPath();
          ctx.strokeStyle = '#22d3ee'; // Cyan
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          
          // Horizontal Center
          ctx.moveTo(r.x, cy);
          ctx.lineTo(r.x + r.w, cy);
          
          // Vertical Center
          ctx.moveTo(cx, r.y);
          ctx.lineTo(cx, r.y + r.h);
          ctx.stroke();

          // 2. Dead Center Dot
          ctx.beginPath();
          ctx.fillStyle = '#ef4444';
          ctx.arc(cx, cy, 2, 0, Math.PI * 2);
          ctx.fill();

          // 3. Baseline / Bottom Line (Solid Green)
          ctx.beginPath();
          ctx.strokeStyle = '#4ade80'; // Green
          ctx.lineWidth = 2;
          ctx.setLineDash([]);
          ctx.moveTo(r.x, r.y + r.h);
          ctx.lineTo(r.x + r.w, r.y + r.h);
          ctx.stroke();
       }
    });

    // Grid Resize Handle
    if (mode === 'grid' && rects.length > 0) {
      const firstRect = rects[0];
      const handleX = firstRect.x + firstRect.w;
      const handleY = firstRect.y + firstRect.h;

      ctx.beginPath();
      ctx.arc(handleX, handleY, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#3b82f6'; 
      ctx.fill();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (isDraggingGrid) {
         ctx.strokeStyle = '#3b82f6';
         ctx.setLineDash([5, 5]);
         ctx.beginPath();
         ctx.moveTo(firstRect.x, handleY);
         ctx.lineTo(handleX, handleY);
         ctx.lineTo(handleX, firstRect.y);
         ctx.stroke();
         ctx.setLineDash([]);
         
         ctx.fillStyle = 'rgba(0,0,0,0.8)';
         ctx.fillRect(handleX + 10, handleY + 10, 80, 24);
         ctx.fillStyle = 'white';
         ctx.font = '12px sans-serif';
         ctx.fillText(`${gridConfig.width} x ${gridConfig.height}`, handleX + 15, handleY + 26);
      }
    }

  }, [sourceImage, rects, manualRect, confirmedRects, mode, gridConfig, isDraggingGrid, fixedSize]);


  const handleMouseDown = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    dragStartRef.current = { x: e.clientX, y: e.clientY };

    // 1. Check Grid Handle
    if (mode === 'grid' && rects.length > 0) {
       const firstRect = rects[0];
       const handleX = firstRect.x + firstRect.w;
       const handleY = firstRect.y + firstRect.h;
       if (Math.hypot(x - handleX, y - handleY) < 15 * Math.max(scaleX, 1)) {
         setIsDraggingGrid(true);
         initialGridRef.current = { w: gridConfig.width, h: gridConfig.height };
         return;
       }
    }

    // 2. Manual Mode Logic
    if (mode === 'manual') {
      if (fixedSize) {
        // In Fixed mode, if we click inside the box, we drag the box.
        // If we click outside, we move the box there.
        if (manualRect && 
            x >= manualRect.x && x <= manualRect.x + manualRect.w &&
            y >= manualRect.y && y <= manualRect.y + manualRect.h) {
            isDraggingBoxRef.current = true;
        } else {
            // Click outside -> Snap box center to here
            const w = manualSize.w;
            const h = manualSize.h;
            onManualRectChange({ x: x - w/2, y: y - h/2, w, h });
            isDraggingBoxRef.current = true; // Start dragging immediately
        }
      } else {
        // Free draw mode
        isManualDrawingRef.current = true;
        onManualRectChange({ x, y, w: 0, h: 0 });
        dragStartRef.current = { x: x, y: y }; // Store canvas coords for drawing
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Manual: Free Draw
    if (mode === 'manual' && isManualDrawingRef.current && dragStartRef.current) {
        // Here dragStartRef stores Canvas Coords
        const startX = dragStartRef.current.x;
        const startY = dragStartRef.current.y;

        const w = Math.abs(x - startX);
        const h = Math.abs(y - startY);
        const rx = Math.min(x, startX);
        const ry = Math.min(y, startY);

        onManualRectChange({ x: rx, y: ry, w, h });
        return;
    }

    // Manual: Fixed Drag
    if (mode === 'manual' && fixedSize && isDraggingBoxRef.current && dragStartRef.current && manualRect) {
        // Here dragStartRef stores Screen Coords (ClientX/Y)
        const deltaX = (e.clientX - dragStartRef.current.x) * scaleX;
        const deltaY = (e.clientY - dragStartRef.current.y) * scaleY;
        
        onManualRectChange({ 
            ...manualRect, 
            x: manualRect.x + deltaX, 
            y: manualRect.y + deltaY 
        });
        
        dragStartRef.current = { x: e.clientX, y: e.clientY };
        return;
    }

    // Grid: Resize Drag
    if (isDraggingGrid && dragStartRef.current && initialGridRef.current && onGridConfigChange) {
       const deltaX = (e.clientX - dragStartRef.current.x) * scaleX;
       const deltaY = (e.clientY - dragStartRef.current.y) * scaleY;
       const newW = Math.max(4, Math.round(initialGridRef.current.w + deltaX));
       const newH = Math.max(4, Math.round(initialGridRef.current.h + deltaY));
       onGridConfigChange({ ...gridConfig, width: newW, height: newH });
       return;
    }

    // Cursors
    if (mode === 'manual') {
        canvas.style.cursor = fixedSize ? 'move' : 'crosshair';
    } else if (mode === 'grid' && rects.length > 0) {
        const firstRect = rects[0];
        const handleX = firstRect.x + firstRect.w;
        const handleY = firstRect.y + firstRect.h;
        if (Math.hypot(x - handleX, y - handleY) < 15 * Math.max(scaleX, 1)) {
            canvas.style.cursor = 'nwse-resize';
        } else {
            canvas.style.cursor = 'default';
        }
    } else {
        canvas.style.cursor = 'default';
    }
  };

  const handleMouseUp = () => {
    setIsDraggingGrid(false);
    isManualDrawingRef.current = false;
    isDraggingBoxRef.current = false;
    dragStartRef.current = null;
    initialGridRef.current = null;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const img = new Image();
      img.onload = () => {
        img.alt = file.name.split('.')[0];
        setSourceImage(img);
        onManualRectChange({x:0, y:0, w:0, h:0}); 
      };
      img.src = URL.createObjectURL(file);
    }
  };

  const checkerboardStyle = {
    backgroundImage: `
      linear-gradient(45deg, #1f2937 25%, transparent 25%), 
      linear-gradient(-45deg, #1f2937 25%, transparent 25%), 
      linear-gradient(45deg, transparent 75%, #1f2937 75%), 
      linear-gradient(-45deg, transparent 75%, #1f2937 75%)
    `,
    backgroundSize: '20px 20px',
    backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
    backgroundColor: '#111827'
  };

  // Listen for Enter key to add selection to queue
  useEffect(() => {
     const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter' && mode === 'manual' && manualRect) {
           // We can't easily call onAddConfirmedRect here without passing it down from props
           // But generally React props are functions.
        }
     };
     window.addEventListener('keydown', handleKeyDown);
     return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, manualRect]);

  if (!sourceImage) {
    return (
      <div 
        onClick={() => fileInputRef.current?.click()}
        className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-gray-600 rounded-xl m-8 hover:border-blue-500 hover:bg-gray-800/30 transition-all cursor-pointer text-gray-400 gap-4"
      >
        <svg className="w-20 h-20 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        <div className="text-center">
           <h3 className="text-xl font-bold text-gray-200">上传需切割的精灵图 (Sprite Sheet)</h3>
           <p className="text-sm opacity-60 mt-1">支持 PNG, JPG</p>
        </div>
        <input type="file" ref={fileInputRef} hidden accept="image/*" onChange={handleFileUpload} />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto p-8 flex items-center justify-center bg-[#111827] relative"
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
    >
      <div className="relative shadow-2xl border border-gray-700 bg-gray-900">
         <canvas 
           ref={canvasRef} 
           style={{ maxWidth: '100%', maxHeight: '80vh', ...checkerboardStyle }} 
           onMouseDown={handleMouseDown}
           onMouseMove={handleMouseMove}
         />
         {isProcessing && (
           <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-10">
             <div className="text-white font-bold flex flex-col items-center gap-2">
               <svg className="animate-spin h-8 w-8 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
               </svg>
               正在切片...
             </div>
           </div>
         )}
      </div>
      
      <button 
        onClick={() => setSourceImage(null)}
        className="absolute top-4 right-4 bg-gray-800 p-2 rounded-full hover:bg-gray-700 text-gray-400 hover:text-white border border-gray-600 shadow-lg z-20"
        title="清除图片"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-black/70 px-4 py-2 rounded-full text-xs text-white backdrop-blur-md border border-white/10 pointer-events-none">
         {mode === 'manual' 
           ? (fixedSize ? '拖动蓝色框选框，使用右侧面板微调位置 (Enter 确认选区)' : '按住拖拽框选区域 (Enter 确认选区)')
           : `检测到 ${rects.length} 个切片区域 ${mode === 'grid' ? '(拖拽蓝色手柄调整网格)' : ''}`
         }
      </div>
    </div>
  );
});

export default SpriteSlicer;
