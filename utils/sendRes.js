// send response function options are optional 
const sendRes = (res, status = 200, statusCode = true, message = null, data = null) => {
    if(!res) throw new Error('response object is required')
    return res.status(status).json({
        statusCode,
        message,
        data
    })
}

export default sendRes