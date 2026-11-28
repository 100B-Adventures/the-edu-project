export type ImagePixelSize = {
  width: number;
  height: number;
};

export type ImagePixelPoint = {
  x: number;
  y: number;
};

export type PixelRedactionRect = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PublisherPrivateSourceImage = {
  sourceImageId: string;
  privateSourceImageUrl: string;
  alt: string;
};

export type PublicNoteRedactionConfirmation = {
  sourceImageId: string;
  sourceWidth: number;
  sourceHeight: number;
  rectangles: PixelRedactionRect[];
  consent: true;
};

