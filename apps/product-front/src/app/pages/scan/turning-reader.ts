import { BrowserMultiFormatReader } from '@zxing/browser';
import { NotFoundException, Result } from '@zxing/library';

export class TurningReader extends BrowserMultiFormatReader {
    private readonly turnedCanvas = document.createElement('canvas');

    public override decodeFromCanvas(canvas: HTMLCanvasElement): Result {
        try {
            return super.decodeFromCanvas(canvas);
        } catch (error) {
            if (!(error instanceof NotFoundException)) {
                throw error;
            }

            return super.decodeFromCanvas(this.turn(canvas));
        }
    }

    private turn(canvas: HTMLCanvasElement): HTMLCanvasElement {
        const turned = this.turnedCanvas;
        turned.width = canvas.height;
        turned.height = canvas.width;

        const context = turned.getContext('2d', { willReadFrequently: true });
        context?.setTransform(0, 1, -1, 0, canvas.height, 0);
        context?.drawImage(canvas, 0, 0);

        return turned;
    }
}
