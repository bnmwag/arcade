/** The most characters a player name may have. */
export const nameMaxLength = 16

/** Trims a player name and cuts it to the allowed length. Empty means invalid. */
export const formatName = (name: string) => name.trim().slice(0, nameMaxLength)
