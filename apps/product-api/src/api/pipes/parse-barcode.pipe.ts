import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

import { BARCODE_PATTERN } from '@barcodescanner/shared';

@Injectable()
export class ParseBarcodePipe implements PipeTransform<string, string> {
    public transform(value: string): string {
        if (!BARCODE_PATTERN.test(value)) {
            throw new BadRequestException('Not a barcode');
        }

        return value;
    }
}
