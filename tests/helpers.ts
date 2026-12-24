import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

/** Nowy plik zapisu w folderze tymczasowym, żeby testy nie ruszały prawdziwej gry. */
export const temporaryStateFile = () => path.join(mkdtempSync(path.join(tmpdir(), 'gra-')), 'state.json')
