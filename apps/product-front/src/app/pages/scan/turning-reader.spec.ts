import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, ChecksumException, NotFoundException, Result } from '@zxing/library';

import { TurningReader } from './turning-reader';

describe('TurningReader', () => {
    const found = new Result('8710400311003', new Uint8Array(), 0, [], BarcodeFormat.EAN_13);
    const context = { setTransform: vi.fn(), drawImage: vi.fn() };
    let decode: ReturnType<typeof vi.spyOn>;
    let picture: HTMLCanvasElement;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
            context as unknown as CanvasRenderingContext2D
        );
        decode = vi.spyOn(BrowserMultiFormatReader.prototype, 'decodeFromCanvas');
        picture = document.createElement('canvas');
        picture.width = 640;
        picture.height = 480;
    });

    afterEach(() => vi.restoreAllMocks());

    it('reads the picture as it is when a code is found in it', () => {
        decode.mockReturnValue(found);

        expect(new TurningReader().decodeFromCanvas(picture)).toBe(found);
        expect(decode).toHaveBeenCalledTimes(1);
        expect(context.drawImage).not.toHaveBeenCalled();
    });

    it('turns the picture a quarter and reads it again when nothing is found, for a code that stands upright', () => {
        decode.mockImplementationOnce(() => {
            throw new NotFoundException();
        });
        decode.mockReturnValueOnce(found);

        expect(new TurningReader().decodeFromCanvas(picture)).toBe(found);

        const turned = decode.mock.calls[1][0] as HTMLCanvasElement;
        expect(turned).not.toBe(picture);
        expect([turned.width, turned.height]).toEqual([480, 640]);
        expect(context.setTransform).toHaveBeenCalledWith(0, 1, -1, 0, 480, 0);
        expect(context.drawImage).toHaveBeenCalledWith(picture, 0, 0);
    });

    it('passes any other failure on without turning', () => {
        decode.mockImplementation(() => {
            throw new ChecksumException();
        });

        expect(() => new TurningReader().decodeFromCanvas(picture)).toThrow(ChecksumException);
        expect(decode).toHaveBeenCalledTimes(1);
    });
});
