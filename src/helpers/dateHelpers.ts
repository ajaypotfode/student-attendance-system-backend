
export const addTowHours = (time: string, hour: number) => {
    const [h, m] = time.split(':');
    const newhour = (Number(h) + hour) % 24;
    return `${String(newhour).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

export const reduceTowHours = (time: string, hour: number) => {
    const [h, m] = time.split(':');
    const newhour = (Number(h) - hour + 24) % 24;
    return `${String(newhour).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}



const TIME_ZONE = 'Asia/Kolkata'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']



export const indianTime = (utcDate: string) => {
    return new Date(utcDate).toLocaleTimeString("en-GB", {
        timeZone: TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    })
}

export const attendanceTimeWindow = (classTime: string) => {
    const now = new Date();
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
    // const time = "16:37";

    const [hours, min] = classTime.split(":").map(Number);

    const givenTime = hours * 60 + min;

    const startTime = givenTime - 15;
    const endTime = givenTime + 30;

    const ist = new Date(now.getTime() + IST_OFFSET_MS)
    const currentMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes()

    // const currentTime = now.getHours() * 60 + now.getMinutes();

    return startTime <= currentMinutes && endTime >= currentMinutes

}


export const qrGenerationTimeWindow = (registeredTime: string) => {
    const registrationTime = new Date(registeredTime);
    const now = new Date();

    const diffInMinutes = (now.getTime() - registrationTime.getTime()) / (1000 * 60);

    return diffInMinutes >= 0 && diffInMinutes <= 30;
}


// Any date -> "yyyy-MM-dd" in India time
export const toDateString = (date: Date | string): string => {
    return new Date(date).toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
}

// Today as "yyyy-MM-dd", the same format already stored in ClassAttendence and summaries
export const getTodayDate = (): string => toDateString(new Date())

// "hh:mm AM/PM", the same format already stored in summaries
export const getCurrentTime = (): string => {
    return new Date()
        .toLocaleTimeString('en-US', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: true })
        .replace(/\s/g, ' ') // newer Node versions put a special narrow space before AM/PM
}

// "2026-10-06" -> "06 Oct 2026"
export const formatDate = (date: string): string => {
    const [year, month, day] = date.split('-')
    return `${day} ${MONTHS[Number(month) - 1]} ${year}`
}

// Class time "09:00" -> "09:00 AM"
export const formatClassTime = (time: string): string => {
    const [hourText, minute] = time.split(':')
    const hour = Number(hourText)
    if (isNaN(hour) || minute === undefined) return time

    const period = hour >= 12 ? 'PM' : 'AM'
    const hour12 = hour % 12 || 12
    return `${hour12 < 10 ? '0' + hour12 : hour12}:${minute} ${period}`
}

