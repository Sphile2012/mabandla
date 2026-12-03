export function createPageUrl(pageName: string) {
    return '/' + pageName.replace(/ /g, '-');
}

export function getPendingFeatureUrl() {
    const path = sessionStorage.getItem('pendingFeature');
    return path?.startsWith('/') && !path.startsWith('//') && !path.includes('\\') ? path : null;
}

export function consumePendingFeatureUrl() {
    const path = getPendingFeatureUrl();
    sessionStorage.removeItem('pendingFeature');
    return path;
}