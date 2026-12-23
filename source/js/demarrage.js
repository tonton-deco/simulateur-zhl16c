if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
const ro = new ResizeObserver(() => later(render)); ro.observe($('bars')); ro.observe($('prof'));
