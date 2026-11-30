export const CONNECTORS: Record<string, { name: string; logo: string }> = {
    ah: { name: 'Albert Heijn', logo: 'assets/connectors/ah.svg' },
    off: { name: 'Open Food Facts', logo: 'assets/connectors/off.svg' }
};

export const sourceNames = (connectorIds: ReadonlyArray<string> = []): Array<string> =>
    connectorIds.map((connectorId) => CONNECTORS[connectorId]?.name ?? connectorId);
