export type ScanSource = 'handheld' | 'phone' | 'app';
export type ScanResult =
    'added' | 'incremented' | 'collected' | 'not_on_list' | 'needs_name' | 'ignored' | 'recipe' | 'recipe_partial';

export const BARCODE_PATTERN = /^\d{6,14}$/;
export const CAMERA_BARCODE_PATTERN = /^\d{8,14}$/;
