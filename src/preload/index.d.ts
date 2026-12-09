import type { OwnwordsApi } from '@shared/api'

declare global {
  interface Window {
    ownwords: OwnwordsApi
  }
}

export {}
