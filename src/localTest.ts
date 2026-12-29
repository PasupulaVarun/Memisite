// The downloadable test build runs without a CDN proxy or the publishing API.
export const localTest = import.meta.env?.MODE === 'localtest' || import.meta.env?.VITE_LOCAL_TEST === '1';
