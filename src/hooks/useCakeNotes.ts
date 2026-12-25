import { useEffect, useState } from 'react'
import type { CakeNotesData } from '../types.ts'
import {
  loadCakeNotes,
  saveCakeNotes,
  STORAGE_KEY,
} from '../lib/storage.ts'

/**
 * Загружает данные из localStorage при старте, сохраняет каждое изменение
 * и синхронизирует состояние между открытыми вкладками браузера.
 */
export function useCakeNotes() {
  const [data, setData] = useState<CakeNotesData>(loadCakeNotes)

  useEffect(() => {
    saveCakeNotes(data)
  }, [data])

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) {
        return
      }

      setData(
        event.storageArea
          ? loadCakeNotes(event.storageArea)
          : loadCakeNotes(),
      )
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  return [data, setData] as const
}
