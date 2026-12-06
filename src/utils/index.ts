import { getSafeReturnUrl } from '../lib/returnUrl.js';

export function createPageUrl(pageName: string) {
    return '/' + pageName.replace(/ /g, '-');
}

export function getPendingFeatureUrl() {
    const path = sessionStorage.getItem('pendingFeature');
    return getSafeReturnUrl(path);
}

export function consumePendingFeatureUrl() {
    const path = getPendingFeatureUrl();
    sessionStorage.removeItem('pendingFeature');
    return path;
}