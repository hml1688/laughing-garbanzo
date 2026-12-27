import { projectsFor, type Language } from '../content'
import { Arrow } from './Marks'
import { paths } from './routes'

export type Work = ReturnType<typeof projectsFor>[number]

export function WorkCard({ item }: { item: Work }) {
  return (
    <a className="work" href={paths.project(item.id)}>
      <div className="work__img">
        <img src={'/projects/' + item.id + '.webp'} alt="" loading="lazy" />
        <span className="work__arrow">
          <Arrow />
        </span>
      </div>
      <div className="work__title">
        <span>{item.name}</span>
        <span>{item.category}</span>
      </div>
    </a>
  )
}

export function Works({ lang }: { lang: Language }) {
  const zh = lang === 'zh'
  return (
    <main>
      <h1 className="page-intro reveal">
        {zh ? '从机械臂到手写笔。' : 'From robot arms to digital ink. '}
        <span>{zh ? '为人和设备之间的每一次互动做设计。' : 'Designing how we use our tools.'}</span>
      </h1>
      <div className="works-grid">
        {projectsFor(lang).map((item) => (
          <WorkCard key={item.id} item={item} />
        ))}
      </div>
    </main>
  )
}
