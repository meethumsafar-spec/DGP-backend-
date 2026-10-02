/*
|--------------------------------------------------------------------------
| React static routes
|--------------------------------------------------------------------------
*/

const reactRoutes = new Set([
    "/",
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