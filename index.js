// flow of the program
// user visits site
// check session cookie
// not logged in = send to login page
// logged in = send to dashboard
// login success = create session = set cookie
// access protected route
// click logout = destroy session and clear cookie


const dns = require('dns')
dns.setServers(['8.8.8.8', '1.1.1.1'])

const http = require('http')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const { MongoClient, ObjectId } = require('mongodb')
require('dotenv').config()



const uri = process.env.MONGO_URI
const client = new MongoClient(uri)

let buddydb
let usersCollection

async function connectDB() {
    try {
        await client.connect()

        const db = client.db('buddydb')

        buddydb = db.collection('pricing')
        usersCollection = db.collection('users')

        console.log('Connected to MongoDB')
    } catch (e) {
        console.error('Connection error:', e)
        process.exit(1)
    }
}



// in memory session store
// we store this on the server

const sessions = {}

// session expiration time

const SESSION_MAX_AGE = 60 * 60 * 1000 // one hour in milliseconds


// function for new session for a user

function createSession(username) {
    // generate session id
    const sessionId = crypto.randomBytes(32).toString('hex')

    sessions[sessionId] = {
        username: username, // who is logged in
        createdAt: Date.now() // when did they login
    }

    return sessionId
}


// retrieve and validate a session

function getSession(sessionId) {
    if (!sessionId) return null // no session id

    const session = sessions[sessionId]

    if (!session) return null

    // check whether its been an hour or not
    // if session is expired or not
    if (Date.now() - session.createdAt > SESSION_MAX_AGE) {
        delete sessions[sessionId]
        return null
    }

    return session
}


// user clicks logout

function destroySession(sessionId) {
    delete sessions[sessionId]
}


// get session id from cookie

function getSessionIdFromCookie(req) {
    const cookie = req.headers.cookie

    if (!cookie) return null

    const cookies = cookie.split('; ')

    for (let i = 0; i < cookies.length; i++) {
        const parts = cookies[i].split('=')

        if (parts[0] === 'session') {
            return parts[1]
        }
    }

    return null
}



function sendHtml(res, fileName) {
    const filePath = path.join(__dirname, fileName)

    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(404)
            res.end(`File not found: ${fileName}`)
            return
        }

        res.writeHead(200, { 'Content-Type': 'text/html' })
        res.end(content)
    })
}



function sendJs(res, fileName) {
    const filePath = path.join(__dirname, fileName)

    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(404)
            res.end(`File not found: ${fileName}`)
            return
        }

        res.writeHead(200, { 'Content-Type': 'text/javascript' })
        res.end(content)
    })
}



function readBody(req, callback) {
    let body = ''

    req.on('data', chunk => {
        body += chunk
    })

    req.on('end', () => {
        callback(body)
    })
}



const server = http.createServer(async (req, res) => {
    const method = req.method
    const url = req.url.split('?')[0]
    const sessionId = getSessionIdFromCookie(req)
    const session = getSession(sessionId)



    if (method === 'GET' && (url === '/' || url === '/login.html')) {
        if (session) {
            res.writeHead(302, { Location: '/dashboard.html' })
            res.end()
            return
        }

        sendHtml(res, 'login.html')
    }



    else if (method === 'GET' && url === '/dashboard.html') {
        if (!session) {
            res.writeHead(302, { Location: '/login.html' })
            res.end()
            return
        }

        sendHtml(res, 'dashboard.html')
    }



    else if (method === 'GET' && url === '/dashboard.js') {
        sendJs(res, 'dashboard.js')
    }



    else if (method === 'POST' && url === '/login') {
        readBody(req, async body => {
            const data = JSON.parse(body)

            const usernameOrEmail = data.username
            const password = data.password

            const user = await usersCollection.findOne({
                $or: [
                    { username: usernameOrEmail },
                    { email: usernameOrEmail }
                ],
                password: password
            })

            if (!user) {
                res.writeHead(401, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Invalid credentials' }))
                return
            }

            const newSessionId = createSession(user.username)

            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Set-Cookie': `session=${newSessionId}; HttpOnly; Path=/`
            })

            res.end(JSON.stringify({ message: 'Login successful' }))
        })
    }



    else if (method === 'POST' && url === '/logout') {
        destroySession(sessionId)

        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'session=; HttpOnly; Path=/; Max-Age=0'
        })

        res.end(JSON.stringify({ message: 'Logged out' }))
    }



    else if (method === 'GET' && url === '/api/pricing') {
        if (!session) {
            res.writeHead(401, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Not logged in' }))
            return
        }

        const products = await buddydb.find({}).toArray()

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(products))
    }

    else if (method === 'POST' && url === '/api/pricing') {
        if (!session) {
            res.writeHead(401, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Not logged in' }))
            return
        }

        readBody(req, async body => {
            const newProduct = JSON.parse(body)

            await buddydb.insertOne(newProduct)

            res.writeHead(201, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ message: 'Product created' }))
        })
    }

    else if (method === 'PUT' && url.startsWith('/api/pricing/')) {
        if (!session) {
            res.writeHead(401, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Not logged in' }))
            return
        }

        const id = url.split('/').pop()

        readBody(req, async body => {
            const updatedProduct = JSON.parse(body)

            await buddydb.updateOne(
                { _id: new ObjectId(id) },
                { $set: updatedProduct }
            )

            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ message: 'Product updated' }))
        })
    }

    else if (method === 'DELETE' && url.startsWith('/api/pricing/')) {
        if (!session) {
            res.writeHead(401, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Not logged in' }))
            return
        }

        const id = url.split('/').pop()

        await buddydb.deleteOne({ _id: new ObjectId(id) })

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: 'Product deleted' }))
    }

    else {
        res.writeHead(404)
        res.end(`Page not found: ${url}`)
    }
})

const PORT = process.env.PORT || 5959

connectDB().then(() => {
    server.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`)
    })
})
