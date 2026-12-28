export const isHexagonsDrawing = (drawing: DrawingDocument) => {
	return drawing.getFlag('hexagons', 'isHexagonsDrawing') === true;
};

export const getAllHexagonsDrawings = (): DrawingDocument[] => {
	return canvas?.scene?.drawings?.filter(drawing => isHexagonsDrawing(drawing)) ?? [];
};
