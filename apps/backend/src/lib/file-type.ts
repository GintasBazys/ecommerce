export type KnownFileType = "image/png" | "image/jpeg" | "application/pdf"

const SIGNATURES: { type: KnownFileType; bytes: number[] }[] = [
  { type: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { type: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
]

// What a file is by its first bytes. Its name and the type the browser sent can both be wrong.
export function detectFileType(content: Buffer): KnownFileType | null {
  return SIGNATURES.find(({ bytes }) => bytes.every((byte, index) => content[index] === byte))?.type ?? null
}
