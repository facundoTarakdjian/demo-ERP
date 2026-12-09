import { generateDataset } from './generate'
import type { Dataset } from './types'

let _cache: Dataset | null = null
export const getDataset = (): Dataset => _cache ?? (_cache = generateDataset())
