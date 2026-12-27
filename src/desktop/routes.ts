const home = '/desktop/'

export const paths = {
  home,
  about: home + 'about.html',
  works: home + 'works.html',
  contact: home + 'contact.html',
  project: (id: string) => home + 'works/' + id + '.html',
}
