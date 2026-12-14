// Read dropped folders before the browser discards their directory handles.
export async function droppedDocuments(transfer: DataTransfer): Promise<File[]> {
  const roots = Array.from(transfer.items).map(item => item.webkitGetAsEntry?.()).filter(entry => entry !== null && entry !== undefined);
  if (!roots.some(entry => entry.isDirectory)) return Array.from(transfer.files);
  const files: File[] = []; let total = 0;
  async function visit(entry: FileSystemEntry, prefix = "") {
    if ([".git", "__MACOSX", ".DS_Store"].includes(entry.name)) return;
    const path = prefix + entry.name;
    if (entry.isFile && "file" in entry && typeof entry.file === "function") {
      const readFile = entry.file.bind(entry);
      const file: File = await new Promise((resolve, reject) => readFile(resolve, reject));
      total += file.size;
      if (files.length >= 500 || total > 50 * 1024 * 1024) throw new Error("LaTeX project exceeds its file or size limit");
      Object.defineProperty(file, "webkitRelativePath", { value: path }); files.push(file);
    } else if (entry.isDirectory && "createReader" in entry && typeof entry.createReader === "function") {
      const reader: FileSystemDirectoryReader = entry.createReader();
      while (true) { const children: FileSystemEntry[] = await new Promise((resolve, reject) => reader.readEntries(resolve, reject)); if (!children.length) break; for (const child of children) await visit(child, path + "/"); }
    }
  }
  for (const root of roots) await visit(root);
  return files;
}

// The Unassigned destination accepts PDFs only. Do not discard part of a drop
// or interpret a filtered-out drop as a request to open the native picker.
export function requiresModule(files: readonly File[]) {
  return files.some(file => !/\.pdf$/i.test(file.name) || file.webkitRelativePath);
}

// Loose .tex sources and their support files belong together. Each top-level
// ZIP is a complete project, including when several arrive in a single drop.
export function droppedDocumentGroups(files: File[]) {
  const loose = files.filter(file => file.webkitRelativePath || !/\.zip$/i.test(file.name));
  const project = loose.some(file => file.webkitRelativePath || /\.tex$/i.test(file.name));
  return files.flatMap<{ project: boolean; files: File[] }>(file => {
    if (!file.webkitRelativePath && /\.zip$/i.test(file.name)) return [{ project: true, files: [file] }];
    if (!project) return [{ project: false, files: [file] }];
    return file === loose[0] ? [{ project: true, files: loose }] : [];
  });
}
