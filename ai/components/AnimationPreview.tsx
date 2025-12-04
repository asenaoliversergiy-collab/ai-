import React, { useEffect, useState, useRef, useMemo, forwardRef, useImperativeHandle } from 'react';
import { SpriteItem } from '../types';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

export interface AnimationPreviewHandle {
  exportGif: () => Promise<void>;
  exportVideo: () => Promise<void>;
}

interface AnimationPreviewProps {
  items: SpriteItem[];
  fps: number;
  isPlaying: boolean;
  filterText: string;
  backgroundColor: string;
}

const AnimationPreview = forwardRef<AnimationPreviewHandle, AnimationPreviewProps>(({ 
  items, 
  fps, 
  isPlaying, 
  filterText,
  backgroundColor
}, ref) => {
  const [frameIndex, setFrameIndex] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);

  // Filter and Sort items based on name (natural sort order for frame numbers)
  const sequence = useMemo(() => {
    let filtered = items;
    if (filterText.trim()) {
      filtered = items.filter(item => 
        item.name.toLowerCase().includes(filterText.toLowerCase())
      );
    }
    
    // Natural sort
    return filtered.sort((a, b) => 
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [items, filterText]);

  // Expose export methods
  useImperativeHandle(ref, () => ({
    exportGif: async () => {
      if (sequence.length === 0) return;

      const maxWidth = Math.max(...sequence.map(i => i.width), 1);
      const maxHeight = Math.max(...sequence.map(i => i.height), 1);
      
      const encoder = new GIFEncoder();
      
      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = maxWidth;
      tmpCanvas.height = maxHeight;
      const ctx = tmpCanvas.getContext('2d');
      if (!ctx) return;

      const delay = Math.round(1000 / fps);

      for (const item of sequence) {
        ctx.clearRect(0, 0, maxWidth, maxHeight);
        
        // Only draw solid background if requested
        if (backgroundColor !== 'transparent') {
          ctx.fillStyle = backgroundColor;
          ctx.fillRect(0, 0, maxWidth, maxHeight);
        }

        const x = (maxWidth - item.width) / 2;
        const y = (maxHeight - item.height) / 2;
        ctx.drawImage(item.image, x, y);

        const { data: rgba } = ctx.getImageData(0, 0, maxWidth, maxHeight);
        const palette = quantize(rgba, 256);
        const index = applyPalette(rgba, palette);

        encoder.writeFrame(index, maxWidth, maxHeight, { 
            palette, 
            delay, 
            transparent: backgroundColor === 'transparent',
            dispose: -1 
        });
      }

      encoder.finish();
      const buffer = encoder.bytes();
      
      const blob = new Blob([buffer], { type: 'image/gif' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `animation_${Date.now()}.gif`;
      link.click();
    },

    exportVideo: async () => {
      if (!canvasRef.current || sequence.length === 0) return;
      
      // We rely on the visible canvas for capture stream
      // Since the visible canvas has a CSS background, the stream *might* capture transparency 
      // if the browser supports it for WebM, but usually captureStream captures the composition.
      // However, CSS background is NOT part of the canvas context, so it should be transparent in the video.
      const stream = canvasRef.current.captureStream(fps);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `animation_${Date.now()}.webm`;
        link.click();
      };

      recorder.start();
      
      const duration = (sequence.length * (1000 / fps));
      setFrameIndex(0);

      await new Promise(resolve => setTimeout(resolve, duration));
      
      recorder.stop();
    }
  }));

  // Animation Loop
  const animate = (time: number) => {
    if (lastTimeRef.current === 0) {
      lastTimeRef.current = time;
    }

    const deltaTime = time - lastTimeRef.current;
    const interval = 1000 / fps;

    if (deltaTime > interval) {
      if (sequence.length > 0) {
        setFrameIndex(prev => (prev + 1) % sequence.length);
      }
      lastTimeRef.current = time - (deltaTime % interval);
    }

    if (isPlaying) {
      requestRef.current = requestAnimationFrame(animate);
    }
  };

  useEffect(() => {
    if (isPlaying && sequence.length > 0) {
      requestRef.current = requestAnimationFrame(animate);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, fps, sequence.length]);

  useEffect(() => {
    setFrameIndex(0);
  }, [sequence.length, filterText]);

  // Render to Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const currentSprite = sequence[frameIndex];
    const maxWidth = Math.max(...sequence.map(i => i.width), 1);
    const maxHeight = Math.max(...sequence.map(i => i.height), 1);
    
    canvas.width = maxWidth + 40;
    canvas.height = maxHeight + 40;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Only fill background if NOT transparent
    if (backgroundColor !== 'transparent') {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    // We REMOVED the manual checkerboard drawing here.

    if (currentSprite) {
      const x = (canvas.width - currentSprite.width) / 2;
      const y = (canvas.height - currentSprite.height) / 2;
      ctx.drawImage(currentSprite.image, x, y);
    }

  }, [frameIndex, sequence, backgroundColor]);

  // CSS for Checkerboard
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

  if (items.length === 0) {
     return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-4">
        <p>暂无素材，请先导入图片。</p>
      </div>
    );
  }

  if (sequence.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-gray-500 gap-4">
        <p>过滤条件 "{filterText}" 未匹配到任何图片。</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-full w-full gap-8 p-8 relative overflow-hidden">
       
       <div 
         className="relative p-1 bg-gray-700/50 rounded-lg shadow-2xl border border-gray-600 flex items-center justify-center"
         style={{ maxWidth: '100%', maxHeight: '65vh' }}
       >
         <canvas 
           ref={canvasRef} 
           className="rounded"
           style={{ 
             imageRendering: 'pixelated', 
             maxWidth: '100%', 
             maxHeight: '100%',
             objectFit: 'contain',
             // Apply checkerboard via CSS if transparent
             ...(backgroundColor === 'transparent' ? checkerboardStyle : {})
           }} 
         />
         <div className="absolute top-2 right-2 bg-black/60 px-2 py-1 rounded text-[10px] font-mono text-gray-300 pointer-events-none">
           Frame: {frameIndex + 1} / {sequence.length}
         </div>
       </div>

       <div className="flex gap-1 overflow-x-auto max-w-full pb-2 px-2 scrollbar-thin w-full justify-center">
          {sequence.map((_, idx) => (
             <div 
               key={idx} 
               onClick={() => setFrameIndex(idx)}
               className={`w-2 h-2 rounded-full cursor-pointer transition-colors flex-shrink-0 ${idx === frameIndex ? 'bg-orange-500 scale-125' : 'bg-gray-600 hover:bg-gray-500'}`}
             />
          ))}
       </div>

       <div className="text-gray-400 text-sm font-mono truncate max-w-md text-center">
         当前素材: {sequence[frameIndex]?.name || '-'}
       </div>
    </div>
  );
});

export default AnimationPreview;