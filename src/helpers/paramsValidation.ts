export const isValidObjectId = (id: unknown): id is string => {
    return typeof id === 'string' && /^[a-f\d]{24}$/i.test(id)
}

export const isValidDate = (date: unknown): date is string => {
    return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(new Date(date).getTime())
}