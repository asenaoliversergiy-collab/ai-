
import { Rect, SpriteItem } from '../types';
import { v4 as uuidv4 } from 'uuid';

export class SlicerService {

  // Scan the image to find connected non-transparent pixels (Islands)
  async autoDetectSprites(image: HTMLImageElement, options: { minSize: number, mergeDist: number } = { minSize: 2, mergeDist: 0 }): Promise<Rect[]> {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return resolve([]);

      ctx.drawImage(image, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const width = canvas.width;
      const height = canvas.height;
      
      const visited = new Uint8Array(width * height);
      let rects: Rect[] = [];

      // Helper to get index
      const getIdx = (x: number, y: number) => (y * width + x);

      // BFS to find island
      const findIsland = (startX: number, startY: number): Rect | null => {
        let minX = startX, maxX = startX, minY = startY, maxY = startY;
        const stack = [[startX, startY]];
        visited[getIdx(startX, startY)] = 1;
        
        let pixelCount = 0;

        while (stack.length > 0) {
          const [x, y] = stack.pop()!;
          pixelCount++;

          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          // Check 4 neighbors
          const neighbors = [[x+1, y], [x-1, y], [x, y+1], [x, y-1]];
          for (const [nx, ny] of neighbors) {
             if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                const idx = getIdx(nx, ny);
                if (!visited[idx]) {
                   // Check alpha
                   if (data[idx * 4 + 3] > 10) { // Threshold 10 for noise
                      visited[idx] = 1;
                      stack.push([nx, ny]);
                   }
                }
             }
          }
        }

        if (pixelCount < options.minSize) return null; // Filter noise
        return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
      };

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
           const idx = getIdx(x, y);
           if (!visited[idx] && data[idx * 4 + 3] > 10) {
              const rect = findIsland(x, y);
              if (rect) rects.push(rect);
           }
        }
      }

      // Merge logic
      if (options.mergeDist > 0) {
        rects = this.mergeCloseRects(rects, options.mergeDist);
      }

      // Filter by dimension again just in case
      rects = rects.filter(r => r.w >= options.minSize && r.h >= options.minSize);

      resolve(rects);
    });
  }

  // Merges rectangles that are close to each other
  private mergeCloseRects(rects: Rect[], distance: number): Rect[] {
    let merged = true;
    let current = [...rects];
    
    while(merged) {
        merged = false;
        const next: Rect[] = [];
        const used = new Array(current.length).fill(false);

        for(let i=0; i<current.length; i++) {
            if(used[i]) continue;
            let r1 = current[i];
            
            for(let j=i+1; j<current.length; j++) {
                if(used[j]) continue;
                const r2 = current[j];
                
                // Check intersection expanded by distance
                // We check if the expanded rectangles intersect
                const r1x2 = r1.x + r1.w + distance;
                const r1y2 = r1.y + r1.h + distance;
                const r2x2 = r2.x + r2.w;
                const r2y2 = r2.y + r2.h;

                const overlapX = (r1.x - distance) < r2x2 && r1x2 > r2.x;
                const overlapY = (r1.y - distance) < r2y2 && r1y2 > r2.y;

                if (overlapX && overlapY) {
                    // Merge r2 into r1
                    const x = Math.min(r1.x, r2.x);
                    const y = Math.min(r1.y, r2.y);
                    const w = Math.max(r1.x + r1.w, r2.x + r2.w) - x;
                    const h = Math.max(r1.y + r1.h, r2.y + r2.h) - y;
                    r1 = {x, y, w, h};
                    used[j] = true;
                    merged = true;
                }
            }
            next.push(r1);
        }
        current = next;
    }
    return current;
  }

  getGridRects(imageWidth: number, imageHeight: number, cellW: number, cellH: number, padding: number = 0): Rect[] {
    const rects: Rect[] = [];
    if (cellW <= 0 || cellH <= 0) return rects;

    for (let y = 0; y + cellH <= imageHeight; y += (cellH + padding)) {
      for (let x = 0; x + cellW <= imageWidth; x += (cellW + padding)) {
         rects.push({ x, y, w: cellW, h: cellH });
      }
    }
    return rects;
  }

  async cutSprites(sourceImage: HTMLImageElement, rects: Rect[], baseName: string): Promise<SpriteItem[]> {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    const promises = rects.map(async (rect, index) => {
       canvas.width = rect.w;
       canvas.height = rect.h;
       ctx.clearRect(0, 0, rect.w, rect.h);
       ctx.drawImage(sourceImage, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
       
       const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/png'));
       if (!blob) return null;

       const newImg = new Image();
       newImg.src = URL.createObjectURL(blob);
       await new Promise(res => { newImg.onload = res; });

       return {
         id: uuidv4(),
         name: `${baseName}_${index + 1}`,
         image: newImg,
         width: rect.w,
         height: rect.h,
         x: 0,
         y: 0,
         rotated: false,
         file: new File([blob], `${baseName}_${index + 1}.png`, { type: 'image/png' })
       } as SpriteItem;
    });

    const results = await Promise.all(promises);
    return results.filter((r): r is SpriteItem => r !== null);
  }
}

export const slicerService = new SlicerService();
