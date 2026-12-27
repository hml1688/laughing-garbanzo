import { createContext, useContext } from 'react'

// The original case study uses "cn" for its Chinese copy.
export const LanguageContext = createContext<'cn' | 'en'>('cn')
export const useLang = () => ({ lang: useContext(LanguageContext) })
