import { MotionConfig } from 'framer-motion'
import type { Language } from '../content'
import { LanguageContext } from './LanguageContext'
import ScrollVideoHero from './ScrollVideoHero'
import ProjectoMatterStory from './ProjectoMatterStory'
import '@fontsource-variable/orbitron'
import './projecto.css'

export default function ProjectoCaseStudy({ lang }: { lang: Language }) {
  return (
    <LanguageContext.Provider value={lang === 'zh' ? 'cn' : 'en'}>
      <MotionConfig reducedMotion="user">
        <article className="projecto-case-study">
          <ScrollVideoHero />
          <ProjectoMatterStory />
          <p className="projecto-credits">
            {lang === 'zh' ? '手部模型' : 'Hand model'} ·{' '}
            <a
              href="/projects/projecto/models/hand-animation-test.license.txt"
              target="_blank"
              rel="noreferrer"
            >
              Hand animation test — SantosGabriel · CC BY 4.0
            </a>
          </p>
        </article>
      </MotionConfig>
    </LanguageContext.Provider>
  )
}
