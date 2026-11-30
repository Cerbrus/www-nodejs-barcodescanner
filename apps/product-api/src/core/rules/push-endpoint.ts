const PUSH_SERVICES = [
    /^fcm\.googleapis\.com$/,
    /^(.+\.)?push\.apple\.com$/,
    /^updates\.push\.services\.mozilla\.com$/,
    /^(.+\.)?notify\.windows\.com$/
];

export function isPushService(endpoint: string): boolean {
    if (!URL.canParse(endpoint)) {
        return false;
    }
    const { protocol, hostname, port, username, password } = new URL(endpoint);

    return (
        protocol === 'https:' &&
        !port &&
        !username &&
        !password &&
        PUSH_SERVICES.some((service) => service.test(hostname))
    );
}
