export const getReferralCode = (): string => {
  const userId = localStorage.getItem('nr_user_id') || ''
  return userId.replace(/-/g, '').substring(0, 8)
}

export const getReferralLink = (): string => {
  return `https://www.nextroleng.tech/tool?ref=${getReferralCode()}`
}
