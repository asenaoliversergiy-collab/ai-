
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SpriteItem, PackerSettings, PackResult, TabView, Rect } from './types';
import { packerService } from './services/packerService';
import { geminiService } from './services/geminiService';
import ControlPanel from './components/ControlPanel';
import SpriteCanvas, { SpriteCanvasHandle } from './components/SpriteCanvas';
import ImageEditor, { ImageEditorHandle } from './components/ImageEditor';
import AnimationPreview, { AnimationPreviewHandle } from './components/AnimationPreview';
import SpriteSlicer, { SpriteSlicerHandle } from './components/SpriteSlicer';
import { v4 as uuidv4 } from 'uuid';

const App: React.FC = () => {
  const [items, setItems] = useState<SpriteItem[]>([]);
  const [packedData, setPackedData] = useState<PackResult>({ width: 0, height: 0, items: [], fillRate: 0 });
  const [settings, setSettings] = useState<PackerSettings>({
    padding: 2,
    maxWidth: 2048,
    powerOfTwo: false,
    square: false,
    name: 'sprite-atlas'
  });
  const [activeTab, setActiveTab] = useState<TabView>(TabView.PACKER);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPacking, setIsPacking] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  // Editor State
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editorTolerance, setEditorTolerance] = useState(20);
  const [editorSoftness, setEditorSoftness] = useState(2);
  const [editorContiguous, setEditorContiguous] = useState(true);

  // Animation State
  const [animFps, setAnimFps] = useState(12);
  const [animIsPlaying, setAnimIsPlaying] = useState(true);
  const [animFilter, setAnimFilter] = useState('');

  // Slicer State
  const [slicerMode, setSlicerMode] = useState<'auto' | 'grid' | 'manual'>('auto');
  const [slicerGridConfig, setSlicerGridConfig] = useState({ width: 64, height: 64, padding: 0 });
  const [slicerMergeDist, setSlicerMergeDist] = useState(0);
  const [slicerMinSize, setSlicerMinSize] = useState(2);
  const [slicerStayOnTab, setSlicerStayOnTab] = useState(false);
  
  // Slicer Manual State (Lifted)
  const [slicerFixedSize, setSlicerFixedSize] = useState(false);
  const [slicerManualSize, setSlicerManualSize] = useState({ w: 64, h: 64 });
  const [slicerManualRect, setSlicerManualRect] = useState<Rect | null>(null);
  const [slicerConfirmedRects, setSlicerConfirmedRects] = useState<Rect[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<SpriteCanvasHandle>(null);
  const editorRef = useRef<ImageEditorHandle>(null);
  const slicerRef = useRef<SpriteSlicerHandle>(null);
  const animationPreviewRef = useRef<AnimationPreviewHandle>(null);

  // Global Paste Listener
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      // Don't intercept paste if typing in inputs
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.clipboardData && e.clipboardData.items) {
        const files: File[] = [];
        for (let i = 0; i < e.clipboardData.items.length; i++) {
          const item = e.clipboardData.items[i];
          if (item.type.indexOf('image') !== -1) {
            const file = item.getAsFile();
            if (file) files.push(file);
          }
        }
        if (files.length > 0) {
          processFiles(files);
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [activeTab]); 

  // Reset manual rect when fixed size toggled
  useEffect(() => {
    if (slicerFixedSize) {
      // If we switch to fixed size and have no rect, create one
      if (!slicerManualRect) {
         setSlicerManualRect({ x: 10, y: 10, w: slicerManualSize.w, h: slicerManualSize.h });
      } else {
         // Update existing rect size
         setSlicerManualRect({ ...slicerManualRect, w: slicerManualSize.w, h: slicerManualSize.h });
      }
    }
  }, [slicerFixedSize, slicerManualSize]);

  // Auto-pack when items or settings change
  useEffect(() => {
    if (items.length === 0) {
      setPackedData({ width: 0, height: 0, items: [], fillRate: 0 });
      return;
    }
    
    // Debounce packing for performance
    const timer = setTimeout(() => {
        setIsPacking(true);
        // Small delay to allow UI to update loading state
        setTimeout(() => {
            const result = packerService.fit(items, settings);
            const totalArea = result.width * result.height;
            const usedArea = result.items.reduce((acc, item) => acc + (item.width * item.height), 0);
            const fillRate = totalArea > 0 ? (usedArea / totalArea) : 0;
            
            setPackedData({ ...result, fillRate });
            setIsPacking(false);
        }, 10);
    }, 200);

    return () => clearTimeout(timer);
  }, [items, settings]);

  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      processFiles(Array.from(event.target.files));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const processFiles = (files: File[]) => {
    files.forEach(file => {
      if (!file.type.startsWith('image/')) return;
      
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          setItems(prev => [
            ...prev, 
            {
              id: uuidv4(),
              name: file.name.split('.')[0] || `pasted_${Date.now()}`,
              file: file,
              image: img,
              width: img.width,
              height: img.height,
              x: 0, 
              y: 0,
              rotated: false
            }
          ]);
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
    // Switch to packer tab when uploading images, unless we are in slicer
    if (activeTab !== TabView.SLICER) {
      setActiveTab(TabView.PACKER);
    }
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setIsGenerating(true);
    try {
      const base64Image = await geminiService.generateSprite(aiPrompt);
      const img = new Image();
      img.onload = () => {
        setItems(prev => [
          ...prev, 
          {
            id: uuidv4(),
            name: `ai_${Date.now()}`,
            image: img,
            width: img.width,
            height: img.height,
            x: 0, 
            y: 0,
            rotated: false
          }
        ]);
        setAiPrompt('');
        setIsGenerating(false);
        setActiveTab(TabView.PACKER);
      };
      img.src = base64Image;
    } catch (e) {
      alert("生成精灵失败，请检查 API Key 是否有效。");
      setIsGenerating(false);
    }
  };

  const downloadImage = () => {
    const canvas = canvasRef.current?.getCanvas();
    if (!canvas) return;
    
    const link = document.createElement('a');
    link.download = `${settings.name}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const downloadJson = () => {
    const data = {
      meta: {
        app: "SpriteForge",
        version: "1.0",
        image: `${settings.name}.png`,
        format: "RGBA8888",
        size: { w: packedData.width, h: packedData.height },
        scale: 1
      },
      frames: packedData.items.reduce((acc, item) => {
        acc[item.name] = {
          frame: { x: item.x, y: item.y, w: item.width, h: item.height },
          rotated: false,
          trimmed: false,
          spriteSourceSize: { x: 0, y: 0, w: item.width, h: item.height },
          sourceSize: { w: item.width, h: item.height }
        };
        return acc;
      }, {} as Record<string, any>)
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${settings.name}.json`;
    link.click();
  };

  const removeItem = (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
    if (editingItemId === id) {
      setEditingItemId(null);
    }
  };

  const startEditing = (id: string) => {
    setEditingItemId(id);
    setActiveTab(TabView.EDITOR);
  };

  const saveEditedImage = (newImage: HTMLImageElement) => {
    if (!editingItemId) return;
    
    setItems(prev => prev.map(item => {
      if (item.id === editingItemId) {
        return {
          ...item,
          image: newImage,
          width: newImage.width,
          height: newImage.height
        };
      }
      return item;
    }));
    
    setActiveTab(TabView.PACKER);
    setEditingItemId(null);
  };

  const getEditingItem = () => items.find(i => i.id === editingItemId) || null;

  const handleSlicerImport = (newItems: any[]) => {
    setItems(prev => [...prev, ...newItems]);
    // Clear queue after import
    setSlicerConfirmedRects([]);
    
    // Only switch tab if NOT stay mode
    if (!slicerStayOnTab) {
      setActiveTab(TabView.PACKER);
    } else {
      // Optional: Show a toast? For now just visual cue by clearing rects
      // If free mode, also clear current manual rect
      if (!slicerFixedSize) {
        setSlicerManualRect(null);
      }
    }
  };

  const handleAddConfirmedRect = () => {
    if (slicerManualRect && slicerManualRect.w > 0 && slicerManualRect.h > 0) {
      setSlicerConfirmedRects(prev => [...prev, slicerManualRect]);
      // If free mode, clear manual rect so user can draw next one
      if (!slicerFixedSize) {
        setSlicerManualRect(null);
      }
      // If fixed size, we KEEP manualRect as the 'cursor/stamp'
    }
  };

  const handleUndoConfirmedRect = () => {
    setSlicerConfirmedRects(prev => {
      const newArr = [...prev];
      newArr.pop();
      return newArr;
    });
  };

  // Batch Resize Function
  const handleBatchResize = async (targetW: number, targetH: number) => {
    if (targetW <= 0 || targetH <= 0 || items.length === 0) return;
    
    const newItems = await Promise.all(items.map(async (item) => {
       const canvas = document.createElement('canvas');
       canvas.width = targetW;
       canvas.height = targetH;
       const ctx = canvas.getContext('2d');
       if (!ctx) return item;

       // Explicitly clear (although fresh canvas is transparent)
       ctx.clearRect(0, 0, targetW, targetH);

       // Draw centered
       const x = (targetW - item.width) / 2;
       const y = (targetH - item.height) / 2;
       
       ctx.drawImage(item.image, x, y);
       
       const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
       if (!blob) return item;
       
       const newImg = new Image();
       newImg.src = URL.createObjectURL(blob);
       await new Promise(r => { newImg.onload = r; });

       return {
         ...item,
         image: newImg,
         width: targetW,
         height: targetH
       };
    }));
    
    setItems(newItems);
  };

  // Export Handlers
  const handleExportGif = async () => {
    if (!animationPreviewRef.current) return;
    setIsExporting(true);
    try {
      await animationPreviewRef.current.exportGif();
    } catch (e) {
      console.error("GIF export failed", e);
    }
    setIsExporting(false);
  };

  const handleExportVideo = async () => {
    if (!animationPreviewRef.current) return;
    setIsExporting(true);
    try {
      await animationPreviewRef.current.exportVideo();
    } catch (e) {
      console.error("Video export failed", e);
    }
    setIsExporting(false);
  };

  return (
    <div 
      className="flex h-screen w-screen bg-gray-900 text-white overflow-hidden font-sans relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-blue-500/20 border-4 border-blue-500 border-dashed m-4 rounded-3xl flex items-center justify-center backdrop-blur-sm pointer-events-none">
          <div className="text-4xl font-bold text-white drop-shadow-lg animate-bounce">
            释放鼠标上传图片
          </div>
        </div>
      )}
      
      {/* Sidebar Controls */}
      <ControlPanel 
        settings={settings} 
        onSettingChange={setSettings}
        onDownload={downloadImage}
        onDownloadJson={downloadJson}
        onImportImages={triggerFileUpload}
        itemCount={items.length}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isPacking={isPacking}
        // Editor Props
        editorTolerance={editorTolerance}
        setEditorTolerance={setEditorTolerance}
        editorSoftness={editorSoftness}
        setEditorSoftness={setEditorSoftness}
        editorContiguous={editorContiguous}
        setEditorContiguous={setEditorContiguous}
        onDefringe={() => editorRef.current?.defringe()}
        // Animation Props
        animFps={animFps}
        setAnimFps={setAnimFps}
        animIsPlaying={animIsPlaying}
        setAnimIsPlaying={setAnimIsPlaying}
        animFilter={animFilter}
        setAnimFilter={setAnimFilter}
        onExportGif={handleExportGif}
        onExportVideo={handleExportVideo}
        isExporting={isExporting}
        // Slicer Props
        slicerMode={slicerMode}
        setSlicerMode={setSlicerMode}
        slicerGridConfig={slicerGridConfig}
        setSlicerGridConfig={setSlicerGridConfig}
        onSliceExecute={() => slicerRef.current?.executeSlice()}
        slicerMergeDist={slicerMergeDist}
        setSlicerMergeDist={setSlicerMergeDist}
        slicerMinSize={slicerMinSize}
        setSlicerMinSize={setSlicerMinSize}
        slicerStayOnTab={slicerStayOnTab}
        setSlicerStayOnTab={setSlicerStayOnTab}
        // Slicer Manual Props
        slicerFixedSize={slicerFixedSize}
        setSlicerFixedSize={setSlicerFixedSize}
        slicerManualSize={slicerManualSize}
        setSlicerManualSize={setSlicerManualSize}
        slicerManualRect={slicerManualRect}
        setSlicerManualRect={setSlicerManualRect}
        slicerConfirmedRects={slicerConfirmedRects}
        onAddConfirmedRect={handleAddConfirmedRect}
        onUndoConfirmedRect={handleUndoConfirmedRect}
        // Batch Props
        onBatchResize={handleBatchResize}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Header / Top Bar */}
        <header className="h-16 border-b border-gray-700 bg-gray-800 flex items-center justify-between px-8 shadow-sm">
           <div className="flex items-center gap-4">
              <h2 className="text-lg font-medium text-gray-200">
                {activeTab === TabView.PACKER && '精灵图预览 (Preview)'}
                {activeTab === TabView.GENERATOR && 'AI 资产生成器 (Generator)'}
                {activeTab === TabView.EDITOR && '智能抠图编辑器 (Magic Wand Editor)'}
                {activeTab === TabView.ANIMATION && '序列帧动画预览 (Animation)'}
                {activeTab === TabView.SLICER && '智能切片工具 (Slicer)'}
              </h2>
              {isPacking && <span className="text-xs text-yellow-500 animate-pulse">正在打包...</span>}
           </div>
           
           {activeTab === TabView.PACKER && (
             <div className="flex items-center gap-4 text-sm text-gray-400">
                <span>尺寸: <strong className="text-white">{packedData.width} x {packedData.height}</strong></span>
                <span>填充率: <strong className="text-white">{Math.round(packedData.fillRate * 100)}%</strong></span>
             </div>
           )}
        </header>

        {/* Workspace */}
        <main className="flex-1 overflow-hidden relative flex">
          
          {/* Main Canvas / Generator View */}
          <div className="flex-1 overflow-hidden bg-[#0f1115] relative flex flex-col">
            
            {activeTab === TabView.PACKER && (
              <div className="flex-1 overflow-auto p-8 flex items-center justify-center">
                <SpriteCanvas 
                  ref={canvasRef}
                  width={packedData.width || 512}
                  height={packedData.height || 512}
                  items={packedData.items}
                  showOutlines={true}
                  padding={settings.padding}
                  backgroundColor="transparent"
                  onImportImages={triggerFileUpload}
                />
              </div>
            )}

            {activeTab === TabView.ANIMATION && (
               <AnimationPreview 
                 ref={animationPreviewRef}
                 items={items}
                 fps={animFps}
                 isPlaying={animIsPlaying}
                 filterText={animFilter}
                 backgroundColor="transparent"
               />
            )}

            {activeTab === TabView.SLICER && (
              <SpriteSlicer 
                 ref={slicerRef}
                 onSliceComplete={handleSlicerImport}
                 mode={slicerMode}
                 gridConfig={slicerGridConfig}
                 onGridConfigChange={setSlicerGridConfig}
                 mergeDist={slicerMergeDist}
                 minSize={slicerMinSize}
                 // Manual Props
                 manualRect={slicerManualRect}
                 onManualRectChange={setSlicerManualRect}
                 fixedSize={slicerFixedSize}
                 manualSize={slicerManualSize}
                 confirmedRects={slicerConfirmedRects}
              />
            )}

            {activeTab === TabView.GENERATOR && (
              <div className="flex-1 overflow-auto p-8 flex items-center justify-center">
                <div className="max-w-xl w-full flex flex-col gap-6 items-center justify-center">
                   <div className="w-full bg-gray-800 rounded-xl p-8 border border-gray-700 shadow-2xl">
                      <h3 className="text-xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">生成新素材</h3>
                      <p className="text-gray-400 mb-6 text-sm">
                        描述您需要的游戏素材，Gemini AI 将为您生成适合制作精灵图的高质量图像。
                      </p>
                      
                      <textarea 
                        className="w-full h-32 bg-gray-900 border border-gray-600 rounded-lg p-4 text-white resize-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                        placeholder="例如：一个带有发光效果的像素风蓝色魔法药水瓶..."
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                      />

                      <button 
                        onClick={handleAiGenerate}
                        disabled={isGenerating || !aiPrompt.trim()}
                        className="mt-6 w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-lg shadow-lg transform transition-all active:scale-95 disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-2"
                      >
                        {isGenerating ? (
                          <>
                            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            生成中...
                          </>
                        ) : (
                          '开始生成 (Generate)'
                        )}
                      </button>
                   </div>
                </div>
              </div>
            )}

            {activeTab === TabView.EDITOR && (
              <ImageEditor 
                ref={editorRef}
                item={getEditingItem()}
                tolerance={editorTolerance}
                softness={editorSoftness}
                contiguous={editorContiguous}
                onSave={saveEditedImage}
                onCancel={() => setActiveTab(TabView.PACKER)}
              />
            )}
          </div>

          {/* Right Sidebar: Item List */}
          <div className="w-64 bg-gray-800 border-l border-gray-700 flex flex-col shadow-xl z-20">
            <div className="p-4 border-b border-gray-700 bg-gray-800 z-10">
               <h3 className="font-semibold text-gray-300 mb-4">素材列表</h3>
               <button 
                onClick={triggerFileUpload}
                className="w-full py-2 border-2 border-dashed border-gray-500 hover:border-gray-300 text-gray-400 hover:text-white rounded-lg transition-colors text-sm font-medium flex items-center justify-center gap-2"
               >
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                 添加图片文件
               </button>
               <input 
                 type="file" 
                 ref={fileInputRef} 
                 className="hidden" 
                 multiple 
                 accept="image/*" 
                 onChange={handleFileUpload} 
               />
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
              {items.map(item => (
                <div 
                  key={item.id} 
                  className={`group flex items-center gap-2 bg-gray-900 p-2 rounded border transition-all ${editingItemId === item.id ? 'border-green-500 ring-1 ring-green-500' : 'border-gray-700 hover:border-gray-500'}`}
                >
                  <div className="w-10 h-10 bg-gray-800 rounded flex items-center justify-center overflow-hidden border border-gray-700">
                    <img src={item.image.src} alt="" className="max-w-full max-h-full object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-white truncate">{item.name}</div>
                    <div className="text-[10px] text-gray-500">{item.width}x{item.height}</div>
                  </div>
                  <div className="flex gap-1">
                    <button 
                      title="抠图/编辑"
                      onClick={() => startEditing(item.id)}
                      className={`text-gray-500 hover:text-green-400 p-1 rounded hover:bg-gray-800 ${editingItemId === item.id ? 'text-green-400 opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                    </button>
                    <button 
                      title="删除"
                      onClick={() => removeItem(item.id)}
                      className="text-gray-500 hover:text-red-400 p-1 rounded hover:bg-gray-800 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                       <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                </div>
              ))}
              {items.length === 0 && (
                <div className="text-center p-4 text-gray-500 text-xs mt-10">
                  暂无图片。<br/>点击左侧“导入图片”、拖拽上传、或直接 <kbd className="bg-gray-700 px-1 rounded">Ctrl+V</kbd> 粘贴图片。
                </div>
              )}
            </div>
          </div>

        </main>
      </div>
    </div>
  );
};

export default App;
