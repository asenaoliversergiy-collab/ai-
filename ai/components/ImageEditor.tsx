
import React, { useRef, useEffect, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import { SpriteItem } from '../types';

export interface ImageEditorHandle {
  defringe: () => void;
}

interface ImageEditorProps {
  item: SpriteItem | null;
  tolerance: number;
  softness: number;
  contiguous: boolean;
  onSave: (newImage: HTMLImageElement) => void;
  onCancel: () => void;
}

const ImageEditor = forwardRef<ImageEditorHandle, ImageEditorProps>(({ 
  item, 
  tolerance, 
  softness,
  contiguous,
  onSave, 
  onCancel 
}, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [scale, setScale] = useState(1);
  
  // To support live preview of Tolerance/Softness adjustments, 
  // we store the state BEFORE the current flood fill operation.
  // When props change, we re-run the flood fill on 'lastBaseImage'.
  const lastBaseImage = useRef<ImageData | null>(null);
  const lastClickPoint = useRef<{x: number, y: number} | null>(null);

  // Expose methods to parent
  useImperativeHandle(ref, () => ({
    defringe: handleDefringe
  }));

  // Initialize canvas with image
  useEffect(() => {
    if (!item || !canvasRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Reset canvas size to image size
    canvas.width = item.width;
    canvas.height = item.height;

    // Draw initial image
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(item.image, 0, 0);

    // Save initial state to history
    const initialData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory([initialData]);
    
    // Clear live preview state
    lastBaseImage.current = null;
    lastClickPoint.current = null;

    // Auto-fit scale
    const containerH = canvas.parentElement?.parentElement?.clientHeight || 500;
    const containerW = canvas.parentElement?.parentElement?.clientWidth || 500;
    const scaleH = containerH / item.height;
    const scaleW = containerW / item.width;
    // Set initial scale to fit, but max 1.0 initially
    setScale(Math.min(scaleW, scaleH, 1) * 0.9);

  }, [item]);

  const handleUndo = () => {
    if (history.length <= 1 || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear live preview state on undo to prevent weird states
    lastBaseImage.current = null;
    lastClickPoint.current = null;

    const newHistory = [...history];
    newHistory.pop(); // Remove current state
    const previousState = newHistory[newHistory.length - 1];
    
    ctx.putImageData(previousState, 0, 0);
    setHistory(newHistory);
  };

  const handleSave = () => {
    if (!canvasRef.current) return;
    const newSrc = canvasRef.current.toDataURL('image/png');
    const img = new Image();
    img.onload = () => onSave(img);
    img.src = newSrc;
  };

  const handleDefringe = () => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const outputData = ctx.createImageData(w, h);
    const out = outputData.data;

    // Copy original first
    out.set(data);

    // Erode Algorithm:
    // If a pixel is opaque but has a transparent neighbor, reduce its alpha (erode it).
    // This helps remove halos.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        
        // Skip fully transparent pixels
        if (data[idx + 3] === 0) continue;

        let isBorder = false;

        // Check 4 neighbors
        const neighbors = [
           [x-1, y], [x+1, y], [x, y-1], [x, y+1]
        ];

        for (const [nx, ny] of neighbors) {
           if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const nIdx = (ny * w + nx) * 4;
              if (data[nIdx + 3] === 0) {
                 isBorder = true;
                 break;
              }
           }
        }

        if (isBorder) {
          // It's a border pixel, erode it (make transparent)
          out[idx + 3] = 0;
        }
      }
    }

    ctx.putImageData(outputData, 0, 0);
    setHistory(prev => [...prev, outputData]);
    // Clear live preview since we changed data structurally
    lastBaseImage.current = null;
    lastClickPoint.current = null;
  };

  // Re-run algorithm when sliders change
  useEffect(() => {
    if (lastBaseImage.current && lastClickPoint.current) {
       runFloodFill(lastBaseImage.current, lastClickPoint.current.x, lastClickPoint.current.y, false);
    }
  }, [tolerance, softness, contiguous]);

  const runFloodFill = (baseData: ImageData, startX: number, startY: number, saveToHistory: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = baseData.width;
    const h = baseData.height;
    // Work on a copy of the data
    const newData = new Uint8ClampedArray(baseData.data);
    
    const startPos = (startY * w + startX) * 4;
    const targetR = baseData.data[startPos];
    const targetG = baseData.data[startPos + 1];
    const targetB = baseData.data[startPos + 2];
    const targetA = baseData.data[startPos + 3];

    // If clicking on already transparent area, do nothing
    if (targetA === 0) return;

    // Pre-calculate squared tolerance for Euclidean distance
    // Max distance in RGB space is approx 441. 
    // We map 0-100 tolerance to this range.
    const maxDist = 441; 
    const tolDist = (tolerance / 100) * maxDist;
    const softDist = (softness / 100) * maxDist; // Extra range for softness
    const totalDist = tolDist + softDist;

    const visited = new Uint8Array(w * h); 
    const stack = [[startX, startY]];

    const checkColor = (idx: number) => {
      const r = baseData.data[idx];
      const g = baseData.data[idx + 1];
      const b = baseData.data[idx + 2];
      const a = baseData.data[idx + 3];

      // Euclidean Distance
      const dist = Math.sqrt(
        (r - targetR) ** 2 + 
        (g - targetG) ** 2 + 
        (b - targetB) ** 2
      );
      
      return dist;
    };

    if (contiguous) {
        while (stack.length > 0) {
            const [x, y] = stack.pop()!;
            const idx = (y * w + x);
            const pos = idx * 4;

            if (visited[idx]) continue;
            visited[idx] = 1; // Mark as visited immediately

            const dist = checkColor(pos);

            // Logic:
            // If dist < tolDist -> Fully Remove (Alpha = 0)
            // If dist < totalDist -> Feather (Alpha = Partial)
            // If dist > totalDist -> Keep (Stop propagation if strict, but for softness we might need to peek?)
            // For standard magic wand: we propagate as long as it's within "Selection" range.
            
            if (dist <= totalDist) {
                // Calculate Alpha
                if (dist <= tolDist) {
                    newData[pos + 3] = 0;
                } else {
                    // Soft edge
                    // dist is between tolDist and totalDist
                    // Normalized 0 to 1
                    const factor = (dist - tolDist) / softDist; 
                    // Factor 0 = close to tolerance (transparent)
                    // Factor 1 = close to limit (opaque)
                    newData[pos + 3] = Math.max(0, Math.min(255, factor * 255));
                }

                // Add neighbors
                if (x > 0) stack.push([x - 1, y]);
                if (x < w - 1) stack.push([x + 1, y]);
                if (y > 0) stack.push([x, y - 1]);
                if (y < h - 1) stack.push([x, y + 1]);
            }
        }
    } else {
        // Global
        for (let i = 0; i < newData.length; i += 4) {
             const dist = checkColor(i);
             if (dist <= totalDist) {
                if (dist <= tolDist) {
                    newData[i + 3] = 0;
                } else {
                    const factor = (dist - tolDist) / softDist; 
                    newData[i + 3] = Math.max(0, Math.min(255, factor * 255));
                }
             }
        }
    }

    const finalImageData = new ImageData(newData, w, h);
    ctx.putImageData(finalImageData, 0, 0);

    if (saveToHistory) {
       setHistory(prev => [...prev, finalImageData]);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    
    // Grab the CURRENT state of canvas as the base for this operation
    const baseImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    // Update refs for live previewing
    lastBaseImage.current = baseImageData;
    lastClickPoint.current = { x, y };

    runFloodFill(baseImageData, x, y, true);
  };

  const zoomIn = () => setScale(s => s * 1.2);
  const zoomOut = () => setScale(s => Math.max(0.1, s / 1.2));

  if (!item) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-4">
        <svg className="w-16 h-16 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
        <p>请从右侧列表点击 <span className="inline-block p-1 bg-gray-700 rounded"><svg className="w-3 h-3 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg></span> 编辑图片</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full relative">
       {/* Toolbar overlay */}
       <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-10 bg-gray-800/90 backdrop-blur border border-gray-600 rounded-full px-4 py-2 flex gap-4 shadow-xl items-center">
          <span className="text-gray-300 text-sm font-medium hidden md:inline">魔棒工具</span>
          
          <div className="flex items-center gap-1 border-l border-r border-gray-600 px-2 mx-1">
             <button onClick={zoomOut} className="p-1 hover:text-white text-gray-400" title="Zoom Out">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" /></svg>
             </button>
             <span className="text-xs w-10 text-center text-gray-400">{Math.round(scale * 100)}%</span>
             <button onClick={zoomIn} className="p-1 hover:text-white text-gray-400" title="Zoom In">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
             </button>
          </div>

          <button 
            onClick={handleUndo}
            disabled={history.length <= 1}
            className="flex items-center gap-1 text-sm text-gray-300 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
            <span className="hidden sm:inline">撤销</span>
          </button>
       </div>

       {/* Canvas Container */}
       {/* FIX: Changed from 'items-center justify-center' to 'flex' with child 'm-auto' */}
       {/* This allows scrolling to top/left when content is larger than container */}
       <div className="flex-1 overflow-auto bg-[#1f2937] relative flex p-8">
          {/* Checkerboard background for transparency */}
          <div 
            className="shadow-2xl border border-gray-600 m-auto flex-shrink-0"
            style={{ 
              width: item.width * scale, 
              height: item.height * scale,
              backgroundImage: 'linear-gradient(45deg, #2a323d 25%, transparent 25%), linear-gradient(-45deg, #2a323d 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2a323d 75%), linear-gradient(-45deg, transparent 75%, #2a323d 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
            }}
          >
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              style={{ width: '100%', height: '100%', cursor: 'crosshair', display: 'block' }}
            />
          </div>
       </div>

       {/* Bottom Actions */}
       <div className="h-16 bg-gray-800 border-t border-gray-700 flex items-center justify-between px-8 z-20">
          <div className="text-sm text-gray-400">
             点击画面任意颜色以去除背景
          </div>
          <div className="flex gap-4">
             <button 
               onClick={onCancel}
               className="px-6 py-2 rounded-lg text-gray-300 hover:bg-gray-700 hover:text-white transition-all font-medium"
             >
               取消
             </button>
             <button 
               onClick={handleSave}
               className="px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-lg transition-all font-medium flex items-center gap-2"
             >
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
               保存修改
             </button>
          </div>
       </div>
    </div>
  );
});

export default ImageEditor;
