
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpriteItem {
  id: string;
  name: string;
  file?: File;
  image: HTMLImageElement;
  width: number;
  height: number;
  x: number;
  y: number;
  rotated: boolean;
}

export interface PackResult {
  width: number;
  height: number;
  items: SpriteItem[];
  fillRate: number;
}

export interface PackerSettings {
  padding: number;
  maxWidth: number;
  powerOfTwo: boolean;
  square: boolean;
  name: string;
}

export enum TabView {
  PACKER = 'PACKER',
  GENERATOR = 'GENERATOR',
  EDITOR = 'EDITOR',
  ANIMATION = 'ANIMATION',
  SLICER = 'SLICER'
}
