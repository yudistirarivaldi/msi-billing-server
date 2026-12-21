// Warna tetap per tipe panggilan, sama di Dashboard dan Usage Dept Profiles (warna ikut tipe, bukan urutan).
export const TYPE_COLORS = { SLI: '#D72821', 'Mobile Phone': '#257de0', SLJJ: '#f2a600', Local: '#00b894', Internal: '#6a4ce2' };
export const TYPE_ORDER = Object.keys(TYPE_COLORS);
export const typeColor = (name) => TYPE_COLORS[name] || '#94a3b8';
