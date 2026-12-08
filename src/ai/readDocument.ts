/**
 * Reads text from a policy photo or PDF inside the browser, so the file is not sent
 * to any AI service. Libraries load on demand; OCR language data needs internet once.
 */
const MAX_PAGES = 3

export async function readDocumentText(file: File): Promise<string> {
  if (file.type !== 'application/pdf') return ocr([file])

  const pdfjs = await import('pdfjs-dist')
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() })
  try {
    const pdf = await task.promise
    const pages = Math.min(pdf.numPages, MAX_PAGES)

    let text = ''
    for (let n = 1; n <= pages; n++) {
      const content = await (await pdf.getPage(n)).getTextContent()
      for (const item of content.items) {
        if ('str' in item) text += item.str + (item.hasEOL ? '\n' : '')
      }
      text += '\n'
    }
    if (text.trim().length > 40) return text

    // Scanned PDF: draw each page and OCR it.
    const images: HTMLCanvasElement[] = []
    for (let n = 1; n <= pages; n++) {
      const page = await pdf.getPage(n)
      const viewport = page.getViewport({ scale: 2 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvas, viewport }).promise
      images.push(canvas)
    }
    return await ocr(images)
  } finally {
    await task.destroy()
  }
}

async function ocr(images: (File | HTMLCanvasElement)[]) {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng')
  try {
    let text = ''
    for (const image of images) text += (await worker.recognize(image)).data.text + '\n'
    return text
  } finally {
    await worker.terminate()
  }
}
