export const getAvatarInitials = (value = '') => {
  const source = value.trim() || 'DT'
  return source
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
}

export const getAvatarGradient = (value = '') => {
  const source = value.trim() || 'DailyTask'
  let hash = 0

  for (let index = 0; index < source.length; index += 1) {
    hash = source.charCodeAt(index) + ((hash << 5) - hash)
  }

  const hueA = Math.abs(hash) % 360
  const hueB = (hueA + 36) % 360

  return {
    background: `linear-gradient(135deg, hsl(${hueA} 72% 58%) 0%, hsl(${hueB} 78% 48%) 100%)`,
    color: '#fff',
  }
}
