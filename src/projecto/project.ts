export type Project = {
  id: string
  slug: string
  name: string
  year: string
  role: string
  roleCn: string
  summary: string
  summaryCn: string
  coverImage: string
  tags: string[]
}

export const projectoProject: Project = {
  id: 'projecto',
  slug: 'projecto',
  name: 'ProjecTo',
  year: '2025',
  role: 'AI Product Designer · Hardware Engineer · Interaction Designer',
  roleCn: 'AI 产品设计 · 硬件工程 · 交互设计',
  summary:
    'A multimodal desktop copilot prototype that routes bounded paper-reading, object-locating, and note-archiving tasks through projection, camera vision, speech, and robotic motion.',
  summaryCn:
    '一个多模态桌面 Copilot 原型，把纸质阅读、物品定位、笔记归档等受控任务路由到投影、摄像头视觉、语音和机械臂动作。',
  coverImage: '/projects/projecto/images/cover.jpg',
  tags: ['Multimodal UX', 'Tool Routing', 'Robotics', 'Projection UI'],
}
