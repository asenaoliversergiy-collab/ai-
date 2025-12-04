
import React, { useState } from 'react';
import { PackerSettings, TabView, Rect } from '../types';

interface ControlPanelProps {
  settings: PackerSettings;
  onSettingChange: (newSettings: PackerSettings) => void;
  onDownload: () => void;
  onDownloadJson: () => void;
  onImportImages: () => void;
  itemCount: number;
  activeTab: TabView;
  setActiveTab: (tab: TabView) => void;
  isPacking: boolean;
  // Editor props
  editorTolerance: number;
  setEditorTolerance: (val: number) => void;
  editorSoftness: number;
  setEditorSoftness: (val: number) => void;
  editorContiguous: boolean;
  setEditorContiguous: (val: boolean) => void;
  onDefringe: () => void;
  // Animation props
  animFps: number;
  setAnimFps: (val: number) => void;
  animIsPlaying: boolean;
  setAnimIsPlaying: (val: boolean) => void;
  animFilter: string;
  setAnimFilter: (val: string) => void;
  onExportGif?: () => void;
  onExportVideo?: () => void;
  isExporting?: boolean;
  // Slicer props
  slicerMode: 'auto' | 'grid' | 'manual';
  setSlicerMode: (val: 'auto' | 'grid' | 'manual') => void;
  slicerGridConfig: { width: number; height: number; padding: number };
  setSlicerGridConfig: (val: { width: number; height: number; padding: number }) => void;
  onSliceExecute: () => void;
  slicerMergeDist: number;
  setSlicerMergeDist: (val: number) => void;
  slicerMinSize: number;
  setSlicerMinSize: (val: number) => void;
  slicerStayOnTab: boolean;
  setSlicerStayOnTab: (val: boolean) => void;
  // Slicer Manual props
  slicerFixedSize: boolean;
  setSlicerFixedSize: (val: boolean) => void;
  slicerManualSize: { w: number; h: number };
  setSlicerManualSize: (val: { w: number; h: number }) => void;
  slicerManualRect: Rect | null;
  setSlicerManualRect: (val: Rect | null) => void;
  slicerConfirmedRects: Rect[];
  onAddConfirmedRect: () => void;
  onUndoConfirmedRect: () => void;
  // Batch tools
  onBatchResize: (w: number, h: number) => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ 
  settings, 
  onSettingChange, 
  onDownload, 
  onDownloadJson, 
  onImportImages,
  itemCount,
  activeTab,
  setActiveTab,
  isPacking,
  editorTolerance,
  setEditorTolerance,
  editorSoftness,
  setEditorSoftness,
  editorContiguous,
  setEditorContiguous,
  onDefringe,
  animFps,
  setAnimFps,
  animIsPlaying,
  setAnimIsPlaying,
  animFilter,
  setAnimFilter,
  onExportGif,
  onExportVideo,
  isExporting,
  slicerMode,
  setSlicerMode,
  slicerGridConfig,
  setSlicerGridConfig,
  onSliceExecute,
  slicerMergeDist,
  setSlicerMergeDist,
  slicerMinSize,
  setSlicerMinSize,
  slicerStayOnTab,
  setSlicerStayOnTab,
  slicerFixedSize,
  setSlicerFixedSize,
  slicerManualSize,
  setSlicerManualSize,
  slicerManualRect,
  setSlicerManualRect,
  slicerConfirmedRects,
  onAddConfirmedRect,
  onUndoConfirmedRect,
  onBatchResize
}) => {
  // Local state for batch resize inputs
  const [resizeW, setResizeW] = useState(64);
  const [resizeH, setResizeH] = useState(64);

  const handleChange = (key: keyof PackerSettings, value: any) => {
    onSettingChange({ ...settings, [key]: value });
  };

  const handleSlicerGridChange = (key: keyof typeof slicerGridConfig, value: number) => {
    setSlicerGridConfig({ ...slicerGridConfig, [key]: value });
  };

  const handleManualRectUpdate = (key: keyof Rect, val: number) => {
    if (!slicerManualRect) return;
    setSlicerManualRect({ ...slicerManualRect, [key]: val });
  };

  const handleManualSizeChange = (key: 'w' | 'h', val: number) => {
    const newSize = { ...slicerManualSize, [key]: val };
    setSlicerManualSize(newSize);
    // If rect exists, update it too
    if (slicerManualRect) {
      setSlicerManualRect({ ...slicerManualRect, [key]: val });
    }
  };

  // Helper to calculate how many slices will be made
  const getSliceCount = () => {
     let count = slicerConfirmedRects.length;
     if (slicerManualRect && slicerManualRect.w > 0 && slicerManualRect.h > 0) {
        count += 1;
     }
     return count;
  };

  return (
    <div className="w-full lg:w-80 bg-gray-800 p-6 flex flex-col gap-6 border-r border-gray-700 h-full overflow-y-auto">
      <div className="flex flex-col gap-2">
         <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
           SpriteForge
         </h1>
         <p className="text-xs text-gray-400">自动化精灵图打包工具</p>
      </div>

      <div className="grid grid-cols-2 gap-2 bg-gray-700 p-1 rounded-lg">
        <button 
          onClick={() => setActiveTab(TabView.PACKER)}
          className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${activeTab === TabView.PACKER ? 'bg-gray-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
        >
          打包预览
        </button>
        <button 
          onClick={() => setActiveTab(TabView.EDITOR)}
          className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${activeTab === TabView.EDITOR ? 'bg-green-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
        >
          智能抠图
        </button>
        <button 
          onClick={() => setActiveTab(TabView.ANIMATION)}
          className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${activeTab === TabView.ANIMATION ? 'bg-orange-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
        >
          动画预览
        </button>
        <button 
          onClick={() => setActiveTab(TabView.SLICER)}
          className={`py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${activeTab === TabView.SLICER ? 'bg-red-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
        >
          切片工具
        </button>
        <button 
          onClick={() => setActiveTab(TabView.GENERATOR)}
          className={`col-span-2 py-2 text-[10px] sm:text-xs font-medium rounded-md transition-all ${activeTab === TabView.GENERATOR ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
        >
          AI 生成
        </button>
      </div>

      {activeTab === TabView.SLICER && (
        <div className="space-y-6 animate-fade-in">
           <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700">
             <h3 className="text-sm font-semibold text-red-400 mb-3 flex items-center gap-2">
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" /></svg>
               切片设置
             </h3>

             <div className="flex bg-gray-800 rounded p-1 mb-4">
               <button 
                 onClick={() => setSlicerMode('auto')}
                 className={`flex-1 py-1 text-[10px] rounded transition-all ${slicerMode === 'auto' ? 'bg-gray-600 text-white shadow' : 'text-gray-400'}`}
               >
                 自动 Auto
               </button>
               <button 
                 onClick={() => setSlicerMode('grid')}
                 className={`flex-1 py-1 text-[10px] rounded transition-all ${slicerMode === 'grid' ? 'bg-gray-600 text-white shadow' : 'text-gray-400'}`}
               >
                 网格 Grid
               </button>
               <button 
                 onClick={() => setSlicerMode('manual')}
                 className={`flex-1 py-1 text-[10px] rounded transition-all ${slicerMode === 'manual' ? 'bg-gray-600 text-white shadow' : 'text-gray-400'}`}
               >
                 手动 Manual
               </button>
             </div>

             {slicerMode === 'manual' && (
               <div className="space-y-4 mb-4">
                 {/* Fixed Size Toggle */}
                 <div className="flex items-center justify-between pb-2 border-b border-gray-700">
                    <label className="text-xs text-gray-300">固定尺寸 (Fixed Size)</label>
                    <div className="relative inline-block w-8 align-middle select-none">
                        <input 
                          type="checkbox" 
                          checked={slicerFixedSize}
                          onChange={(e) => setSlicerFixedSize(e.target.checked)}
                          className="absolute block w-4 h-4 rounded-full bg-white border-4 appearance-none cursor-pointer checked:right-0 right-4"
                        />
                        <label className={`block overflow-hidden h-4 rounded-full cursor-pointer ${slicerFixedSize ? 'bg-red-500' : 'bg-gray-700'}`}></label>
                    </div>
                 </div>

                 {slicerFixedSize && (
                   <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-gray-400">宽 (Width)</label>
                        <input 
                          type="number" 
                          value={slicerManualSize.w}
                          onChange={(e) => handleManualSizeChange('w', parseInt(e.target.value))}
                          className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-gray-400">高 (Height)</label>
                        <input 
                          type="number" 
                          value={slicerManualSize.h}
                          onChange={(e) => handleManualSizeChange('h', parseInt(e.target.value))}
                          className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs"
                        />
                      </div>
                   </div>
                 )}

                 {/* Coordinate Inputs - Only visible if rect exists */}
                 {slicerManualRect && (
                   <div className="bg-gray-800 p-2 rounded border border-gray-600 animate-fade-in">
                     <label className="block text-[10px] text-gray-500 mb-1">当前位置 (Position)</label>
                     <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-gray-400 w-3">X</span>
                          <input 
                            type="number"
                            value={Math.round(slicerManualRect.x)}
                            onChange={(e) => handleManualRectUpdate('x', parseInt(e.target.value))}
                            className="w-full bg-gray-900 border border-gray-700 rounded px-1 py-1 text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-gray-400 w-3">Y</span>
                          <input 
                            type="number"
                            value={Math.round(slicerManualRect.y)}
                            onChange={(e) => handleManualRectUpdate('y', parseInt(e.target.value))}
                            className="w-full bg-gray-900 border border-gray-700 rounded px-1 py-1 text-xs"
                          />
                        </div>
                     </div>
                     <div className="grid grid-cols-2 gap-2 mt-2">
                       <button onClick={() => handleManualRectUpdate('x', slicerManualRect.x - 1)} className="bg-gray-700 hover:bg-gray-600 text-xs py-1 rounded">← 左移</button>
                       <button onClick={() => handleManualRectUpdate('x', slicerManualRect.x + 1)} className="bg-gray-700 hover:bg-gray-600 text-xs py-1 rounded">右移 →</button>
                       <button onClick={() => handleManualRectUpdate('y', slicerManualRect.y - 1)} className="bg-gray-700 hover:bg-gray-600 text-xs py-1 rounded">↑ 上移</button>
                       <button onClick={() => handleManualRectUpdate('y', slicerManualRect.y + 1)} className="bg-gray-700 hover:bg-gray-600 text-xs py-1 rounded">↓ 下移</button>
                     </div>
                   </div>
                 )}
                 
                 {/* Queue Controls */}
                 <div className="pt-2 border-t border-gray-700">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-gray-300">待切割列表: {slicerConfirmedRects.length}</span>
                      {slicerConfirmedRects.length > 0 && (
                        <button onClick={onUndoConfirmedRect} className="text-xs text-gray-400 hover:text-white underline">
                          撤销上一步
                        </button>
                      )}
                    </div>
                    <button 
                      onClick={onAddConfirmedRect}
                      disabled={!slicerManualRect || slicerManualRect.w <= 0}
                      className="w-full py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-xs rounded border border-gray-600 transition-colors mb-2"
                    >
                      添加当前选区 (Enter)
                    </button>
                 </div>

                 <div className="text-gray-400 text-xs">
                   <p className="bg-gray-800 p-2 rounded border border-gray-600">
                     {slicerFixedSize ? (
                       <span>拖动蓝色框选框以定位。</span>
                     ) : (
                       <span>在右侧画布上<span className="text-white font-bold">按住鼠标拖拽</span>来框选区域。</span>
                     )}
                   </p>
                 </div>
               </div>
             )}

             {slicerMode === 'grid' && (
               <div className="space-y-3 mb-4">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-gray-400">宽 (Width)</label>
                      <input 
                        type="number" 
                        value={slicerGridConfig.width}
                        onChange={(e) => handleSlicerGridChange('width', parseInt(e.target.value))}
                        className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-gray-400">高 (Height)</label>
                      <input 
                        type="number" 
                        value={slicerGridConfig.height}
                        onChange={(e) => handleSlicerGridChange('height', parseInt(e.target.value))}
                        className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-400">间距 (Gap/Padding)</label>
                    <input 
                      type="number" 
                      value={slicerGridConfig.padding}
                      onChange={(e) => handleSlicerGridChange('padding', parseInt(e.target.value))}
                      className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs"
                    />
                  </div>
               </div>
             )}
             
             {slicerMode === 'auto' && (
               <div className="space-y-3 mb-4">
                 <div>
                    <div className="flex justify-between mb-1">
                      <label className="text-[10px] text-gray-400">合并间距 (Merge Dist): {slicerMergeDist}px</label>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="50" 
                      value={slicerMergeDist} 
                      onChange={(e) => setSlicerMergeDist(parseInt(e.target.value))}
                      className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-red-500"
                    />
                 </div>

                 <div>
                    <div className="flex justify-between mb-1">
                      <label className="text-[10px] text-gray-400">最小尺寸 (Min Size): {slicerMinSize}px</label>
                    </div>
                    <input 
                      type="range" 
                      min="1" 
                      max="100" 
                      value={slicerMinSize} 
                      onChange={(e) => setSlicerMinSize(parseInt(e.target.value))}
                      className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-red-500"
                    />
                 </div>
               </div>
             )}

             <div className="flex items-center gap-2 mb-3 pt-2 border-t border-gray-700/50">
                <input 
                  type="checkbox" 
                  id="stayOnTab"
                  checked={slicerStayOnTab}
                  onChange={(e) => setSlicerStayOnTab(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-600 text-red-600 bg-gray-800 focus:ring-red-500"
                />
                <label htmlFor="stayOnTab" className="text-xs text-gray-300 select-none">切割后留在本页 (连续操作)</label>
             </div>

             <button 
               onClick={onSliceExecute}
               className="w-full py-2 bg-red-600 hover:bg-red-500 text-white font-bold rounded shadow transition-all text-xs flex items-center justify-center gap-2"
             >
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
               {slicerMode === 'manual' ? `确认切割 (${getSliceCount()}个)` : '确认切割并导入'}
             </button>
           </div>
        </div>
      )}

      {activeTab === TabView.ANIMATION && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700">
             <h3 className="text-sm font-semibold text-orange-400 mb-3 flex items-center gap-2">
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
               播放控制
             </h3>

             <div className="flex gap-2 mb-4">
                <button 
                  onClick={() => setAnimIsPlaying(!animIsPlaying)}
                  className={`flex-1 py-2 rounded text-xs font-bold transition-all ${animIsPlaying ? 'bg-red-500/20 text-red-400 border border-red-500/50' : 'bg-green-500/20 text-green-400 border border-green-500/50'}`}
                >
                  {animIsPlaying ? '暂停 (Pause)' : '播放 (Play)'}
                </button>
             </div>

             <div className="space-y-4">
               <div>
                  <div className="flex justify-between mb-1">
                    <label className="text-xs font-medium text-gray-300">帧率 (FPS): {animFps}</label>
                  </div>
                  <input 
                    type="range" 
                    min="1" 
                    max="60" 
                    value={animFps} 
                    onChange={(e) => setAnimFps(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
                  />
               </div>

               <div>
                 <label className="block text-xs font-medium text-gray-300 mb-1">过滤名称 (Filter)</label>
                 <input 
                   type="text" 
                   placeholder="例如: run, jump..."
                   value={animFilter}
                   onChange={(e) => setAnimFilter(e.target.value)}
                   className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-2 text-white text-xs focus:outline-none focus:border-orange-500"
                 />
               </div>
             </div>
          </div>

          <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700">
             <h3 className="text-sm font-semibold text-blue-400 mb-3 flex items-center gap-2">
               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
               导出动画
             </h3>
             <div className="grid grid-cols-2 gap-2">
                <button 
                  onClick={onExportGif}
                  disabled={isExporting}
                  className="py-2 bg-gray-800 hover:bg-gray-700 border border-gray-600 rounded text-xs text-white transition-all flex flex-col items-center justify-center gap-1 disabled:opacity-50"
                >
                  <span className="font-bold">导出 GIF</span>
                  <span className="text-[9px] text-gray-500">通用图片格式</span>
                </button>
                <button 
                  onClick={onExportVideo}
                  disabled={isExporting}
                  className="py-2 bg-gray-800 hover:bg-gray-700 border border-gray-600 rounded text-xs text-white transition-all flex flex-col items-center justify-center gap-1 disabled:opacity-50"
                >
                  <span className="font-bold">导出视频</span>
                  <span className="text-[9px] text-gray-500">WebM 格式</span>
                </button>
             </div>
             {isExporting && <p className="text-[10px] text-yellow-500 mt-2 text-center animate-pulse">正在生成，请稍候...</p>}
          </div>
        </div>
      )}

      {activeTab === TabView.EDITOR && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700">
            <h3 className="text-sm font-semibold text-green-400 mb-3 flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
              魔棒设置 (抠图)
            </h3>
            
            <div className="space-y-4">
              {/* Tolerance */}
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-xs font-medium text-gray-300">容差 (Tolerance): {editorTolerance}</label>
                </div>
                <input 
                  type="range" 
                  min="1" 
                  max="100" 
                  value={editorTolerance} 
                  onChange={(e) => setEditorTolerance(parseInt(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
                />
              </div>

              {/* Softness */}
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-xs font-medium text-gray-300">柔和度 (Softness): {editorSoftness}</label>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="20" 
                  value={editorSoftness} 
                  onChange={(e) => setEditorSoftness(parseInt(e.target.value))}
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                />
              </div>

              {/* Contiguous Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-gray-700/50">
                <label className="text-sm text-gray-300">连续像素 (Contiguous)</label>
                <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                    <input 
                      type="checkbox" 
                      name="toggle" 
                      id="toggle" 
                      checked={editorContiguous}
                      onChange={(e) => setEditorContiguous(e.target.checked)}
                      className="toggle-checkbox absolute block w-5 h-5 rounded-full bg-white border-4 appearance-none cursor-pointer checked:right-0 right-5"
                    />
                    <label htmlFor="toggle" className={`toggle-label block overflow-hidden h-5 rounded-full cursor-pointer ${editorContiguous ? 'bg-green-500' : 'bg-gray-700'}`}></label>
                </div>
              </div>
            </div>
          </div>
          
          {/* Tools */}
          <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700">
             <h3 className="text-sm font-semibold text-blue-400 mb-3">
               后期处理
             </h3>
             <button 
               onClick={onDefringe}
               className="w-full py-2 bg-gray-800 hover:bg-gray-700 border border-gray-600 rounded text-xs text-white transition-all flex items-center justify-center gap-2"
             >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" /></svg>
                去除杂边 (去绿边)
             </button>
          </div>
        </div>
      )}

      {(activeTab === TabView.PACKER || activeTab === TabView.GENERATOR) && (
        <div className="space-y-4 animate-fade-in">
          {/* Primary Import Button */}
          <button 
            onClick={onImportImages}
            className="w-full py-3 border-2 border-dashed border-gray-500 hover:border-blue-400 hover:text-blue-400 text-gray-300 rounded-lg transition-all flex items-center justify-center gap-2 group"
          >
            <svg className="w-5 h-5 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            <span className="font-medium">导入图片 (Ctrl+V)</span>
          </button>

          {/* Batch Tools */}
          {itemCount > 0 && (
            <div className="bg-gray-900/50 p-3 rounded-lg border border-gray-700 space-y-2">
               <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                 <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" /></svg>
                 批量处理 (Batch)
               </h3>
               
               <div className="pt-1">
                  <label className="block text-[10px] text-gray-400 mb-1">统一扩展画布尺寸 (Center)</label>
                  <div className="flex gap-2 mb-2">
                    <input type="number" value={resizeW} onChange={e=>setResizeW(parseInt(e.target.value))} className="w-1/2 bg-gray-800 text-xs px-2 py-1 rounded border border-gray-600" placeholder="W" />
                    <input type="number" value={resizeH} onChange={e=>setResizeH(parseInt(e.target.value))} className="w-1/2 bg-gray-800 text-xs px-2 py-1 rounded border border-gray-600" placeholder="H" />
                  </div>
                  <button 
                    onClick={() => onBatchResize(resizeW, resizeH)}
                    className="w-full py-1.5 bg-gray-700 hover:bg-gray-600 text-xs text-white rounded border border-gray-600 transition-colors"
                  >
                    执行扩展 (Resize Canvas)
                  </button>
               </div>
            </div>
          )}

          <div className="h-px bg-gray-700 my-2"></div>

          <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">打包设置</h3>
          
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1">间距 (Padding px)</label>
            <input 
              type="number" 
              value={settings.padding} 
              onChange={(e) => handleChange('padding', parseInt(e.target.value))}
              className="w-full bg-gray-900 border border-gray-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1">输出文件名</label>
            <input 
              type="text" 
              value={settings.name} 
              onChange={(e) => handleChange('name', e.target.value)}
              className="w-full bg-gray-900 border border-gray-600 rounded px-3 py-2 text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-sm text-gray-300">2 的幂次方 (POT)</label>
            <input 
              type="checkbox" 
              checked={settings.powerOfTwo} 
              onChange={(e) => handleChange('powerOfTwo', e.target.checked)}
              className="w-4 h-4 rounded border-gray-600 text-blue-600 focus:ring-blue-500 bg-gray-900"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-sm text-gray-300">强制正方形</label>
            <input 
              type="checkbox" 
              checked={settings.square} 
              onChange={(e) => handleChange('square', e.target.checked)}
              className="w-4 h-4 rounded border-gray-600 text-blue-600 focus:ring-blue-500 bg-gray-900"
            />
          </div>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-3">
        <div className="text-xs text-center text-gray-500 mb-2">
          {itemCount} 个素材
        </div>
        <button 
          onClick={onDownload}
          disabled={itemCount === 0 || isPacking}
          className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg shadow-lg transition-all flex items-center justify-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          下载精灵图 (PNG)
        </button>
        <button 
          onClick={onDownloadJson}
          disabled={itemCount === 0 || isPacking}
          className="w-full py-3 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg shadow-lg transition-all flex items-center justify-center gap-2"
        >
           <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
          下载数据 (JSON)
        </button>
      </div>
    </div>
  );
};

export default ControlPanel;
