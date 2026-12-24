// const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000

// import ClassAttendenceModel from "../src/models/ClassAttendenceModel";
// const time = "17:02";
//     const now = new Date();

// const [hours, min] = time.split(":").map(Number);

// const givenTime = hours * 60 + min;

// const startTime = givenTime - 15;
// const endTime = givenTime + 30;

// const ist = new Date(now.getTime() + IST_OFFSET_MS)
// const currentMinutes = ist.getUTCHours() * 60 + ist.getUTCMinutes()

// // const currentTime = now.getHours() * 60 + now.getMinutes();

// // return startTime <= currentMinutes && endTime >= currentMinutes

// // console.log("is Less :", startTime <=currentMinutes && endTime >=currentMinutes);
// // console.log("given Time :", givenTime);
// // console.log("startTime  :", startTime);
// // console.log("currentTime :",currentMinutes)
// // console.log("endTime:", endTime);

// //  const getData=async()=>{
// // const classAttendanceInfo = await ClassAttendenceModel.findOne({ classId: classId });
// // console.log("class Attendance Info :",classAttendanceInfo);
// //  }


// //  getData();



const qrGenerationTimeWindow = (registeredTime) => {
    const registrationTime = new Date(registeredTime);
    const now = new Date();

    const diffInMinutes = (now.getTime() - registrationTime.getTime()) / (1000 * 60);

    console.log("fff :",diffInMinutes);
    

    return diffInMinutes >= 0 && diffInMinutes <= 30;
}


console.log(" :",qrGenerationTimeWindow("2026-12-24T09:32:22.093Z"));
