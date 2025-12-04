import { SpriteItem, PackerSettings } from '../types';

interface Node {
  x: number;
  y: number;
  w: number;
  h: number;
  used: boolean;
  right: Node | null;
  down: Node | null;
}

export class PackerService {
  root: Node | null = null;
  
  // Sort by height first (Descent), then width
  private sortItems(items: SpriteItem[]): SpriteItem[] {
    return [...items].sort((a, b) => {
      if (a.height !== b.height) return b.height - a.height;
      return b.width - a.width;
    });
  }

  fit(blocks: SpriteItem[], settings: PackerSettings): { width: number, height: number, items: SpriteItem[] } {
    let len = blocks.length;
    let w = len > 0 ? blocks[0].width : 0;
    let h = len > 0 ? blocks[0].height : 0;
    
    // Dynamic growing loop
    this.root = { x: 0, y: 0, w: w, h: h, used: false, right: null, down: null };
    
    const sortedBlocks = this.sortItems(blocks);
    const packedBlocks: SpriteItem[] = [];

    for (const block of sortedBlocks) {
      const node = this.findNode(this.root, block.width + settings.padding, block.height + settings.padding);
      if (node) {
        const fit = this.splitNode(node, block.width + settings.padding, block.height + settings.padding);
        block.x = fit.x;
        block.y = fit.y;
        packedBlocks.push(block);
      } else {
        const fit = this.growNode(block.width + settings.padding, block.height + settings.padding);
        block.x = fit.x;
        block.y = fit.y;
        packedBlocks.push(block);
      }
    }

    // Final dimensions adjustment
    let finalW = this.root.w;
    let finalH = this.root.h;

    if (settings.powerOfTwo) {
      finalW = this.toPowerOfTwo(finalW);
      finalH = this.toPowerOfTwo(finalH);
    }
    
    if (settings.square) {
      const max = Math.max(finalW, finalH);
      finalW = max;
      finalH = max;
    }

    return {
      width: finalW,
      height: finalH,
      items: packedBlocks
    };
  }

  private findNode(root: Node | null, w: number, h: number): Node | null {
    if (!root) return null;
    if (root.used) {
      return this.findNode(root.right, w, h) || this.findNode(root.down, w, h);
    } else if (w <= root.w && h <= root.h) {
      return root;
    }
    return null;
  }

  private splitNode(node: Node, w: number, h: number): Node {
    node.used = true;
    node.down = { x: node.x, y: node.y + h, w: node.w, h: node.h - h, used: false, right: null, down: null };
    node.right = { x: node.x + w, y: node.y, w: node.w - w, h: h, used: false, right: null, down: null };
    return node;
  }

  private growNode(w: number, h: number): Node {
    const canGrowDown = (w <= this.root!.w);
    const canGrowRight = (h <= this.root!.h);

    const shouldGrowRight = canGrowRight && (this.root!.h >= (this.root!.w + w));
    const shouldGrowDown = canGrowDown && (this.root!.w >= (this.root!.h + h));

    if (shouldGrowRight) {
      return this.growRight(w, h);
    } else if (shouldGrowDown) {
      return this.growDown(w, h);
    } else if (canGrowRight) {
      return this.growRight(w, h);
    } else if (canGrowDown) {
      return this.growDown(w, h);
    } else {
      // Need to grow both, defaulting to right for simplicity in this context or create a new larger root
      // In a strict max-width scenario we might force down, but here we assume infinite canvas that we crop later
      // Just pick one based on aspect ratio
      return this.root!.w < this.root!.h ? this.growRight(w, h) : this.growDown(w, h);
    }
  }

  private growRight(w: number, h: number): Node {
    const newRoot: Node = {
      x: 0,
      y: 0,
      w: this.root!.w + w,
      h: this.root!.h,
      used: true,
      down: this.root,
      right: { x: this.root!.w, y: 0, w: w, h: this.root!.h, used: false, right: null, down: null }
    };
    this.root = newRoot;
    const node = this.findNode(this.root, w, h);
    if (node) return this.splitNode(node, w, h);
    return { x: 0, y: 0, w: 0, h: 0, used: true, right: null, down: null }; // Fallback
  }

  private growDown(w: number, h: number): Node {
    const newRoot: Node = {
      x: 0,
      y: 0,
      w: this.root!.w,
      h: this.root!.h + h,
      used: true,
      down: { x: 0, y: this.root!.h, w: this.root!.w, h: h, used: false, right: null, down: null },
      right: this.root
    };
    this.root = newRoot;
    const node = this.findNode(this.root, w, h);
    if (node) return this.splitNode(node, w, h);
    return { x: 0, y: 0, w: 0, h: 0, used: true, right: null, down: null }; // Fallback
  }

  private toPowerOfTwo(v: number): number {
    let p = 1;
    while (p < v) p *= 2;
    return p;
  }
}

export const packerService = new PackerService();
