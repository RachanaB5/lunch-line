import { search } from './search.js';
onmessage = ({ data }) => postMessage({ id: data.id, result: search(data.groups, data.options) });
