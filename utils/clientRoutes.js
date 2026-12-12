/*
|--------------------------------------------------------------------------
| React static routes
|--------------------------------------------------------------------------
*/

const reactRoutes = new Set([
    "/",
    "/about-us",
    "/services/seo-service",
    "/services/local-seo-service",
    "/services/link-building",
    "/services/ppc-google-ads",
    "/services/social-media-marketing",
    "/services/web-design-development",
    "/services/app-development",
    "/services/video-marketing",
    "/services/content-marketing",
    "/faqs",
    "/contact-us",
    "/service",
    "/pricing",
]);

/*
|--------------------------------------------------------------------------
| React dynamic routes
|--------------------------------------------------------------------------
*/

const reactDynamicRoutes = [
    // /^\/campaign\/[^/]+$/,
];

/*
|--------------------------------------------------------------------------
| Check whether URL belongs to React Router
|--------------------------------------------------------------------------
*/

const isReactRoute = (pathname) => {
    if (reactRoutes.has(pathname)) {
        return true;
    }

    return reactDynamicRoutes.some((pattern) => pattern.test(pathname));
};

export { isReactRoute };
