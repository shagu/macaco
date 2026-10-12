const fs = require('fs')
const http = require('https')
const path = require('path')
const stream = require('stream')
const shared = require('./shared.js')

class Downloader {
  static processes = {}

  notifier (info) {
    const small = info.downloaded > 0 && `${shared.unit(info.downloaded)} of ${shared.unit(info.size)}`
    shared.popup('Downloading', info.url, small, info.percent)
  }

  fetch (url, file, notify = this.notifier, force, queue, originalUrl) {
    const info = {
      file,
      status: 0,
      size: 0,
      downloaded: 0,
      percent: 0,
      url: originalUrl || url,
      redirect: url,
      queue
    }

    return new Promise((resolve, reject) => {
      // every failure path ends here, so the promise settles exactly once and never hangs
      let settled = false
      const settle = (err) => {
        if (settled) return
        settled = true

        if (err) {
          info.status = -1
          notify(info)
          reject(err)
        } else {
          resolve()
        }
      }

      const request = http.get(url, {
        headers: {
          'User-Agent': 'Macaco [github.com/shagu/macaco]',
          Accept: '*/*'
        },
        timeout: 30000
      }, (response) => {
        // handle redirects, discard the body to release the socket
        if (response.statusCode === 301 || response.statusCode === 302) {
          response.resume()
          info.status = 1
          info.redirect = response.headers.location

          this.fetch(info.redirect, info.file, notify, force, info.queue, info.url)
            .then(() => settle())
            .catch(settle)
        } else if (response.statusCode !== 200) {
          response.resume()
          settle(new Error(`Request for ${info.url} failed with status ${response.statusCode}`))
        } else {
          info.size = parseInt(response.headers['content-length'], 10)

          // create directory
          fs.mkdirSync(path.parse(info.file).dir, { recursive: true })

          // skip download of existing file with same size
          if (!force && fs.existsSync(info.file) && info.size === fs.statSync(info.file).size) {
            response.destroy()
            settle()
            return
          }

          // notify goes here
          response.on('data', (chunk) => {
            info.downloaded += chunk.length

            if (info.size > 0) {
              info.percent = (100.0 * info.downloaded / info.size).toFixed()
            }

            notify(info)
          })

          // stream straight into the file, pipeline also catches aborted transfers
          stream.pipeline(response, fs.createWriteStream(info.file), (err) => {
            if (err) {
              // a truncated file must not pass the size check on the next run
              try {
                if (fs.statSync(info.file).isFile()) fs.rmSync(info.file)
              } catch (cleanup) {
                // the write never reached a file of ours, nothing to clean up
              }

              settle(err)
              return
            }

            info.status = 1
            notify(info)
            settle()
          })
        }
      })

      request.on('timeout', () => {
        // destroy with an error, so the error handler below settles the promise
        request.destroy(new Error('Request timed out'))
      })

      request.on('error', settle)

      notify(info)
    })
  }

  async worker (process) {
    try {
      while (process.tasks[0]) {
        const current = process.tasks.shift()

        try {
          await this.fetch(current.url, current.path, current.notify, current.force, current.queue)
        } catch (err) {
          // a single failure must not stop the queue or leave process.promise rejected
          console.log(`Download of ${current.url} failed: ${err.message}`)
        }
      }
    } finally {
      process.promise = null
    }
  }

  async queue (url, path, notify, force, queueName) {
    // initialize empty process list by name
    if (!Downloader.processes[queueName]) {
      Downloader.processes[queueName] = { count: 0, tasks: [] }
    }

    const process = Downloader.processes[queueName]

    // detect duplicate entries in queue
    const duplicate = process.tasks.find((task) => {
      return task.url === url && task.path === path && task.force === force
    })

    // add new task to the process list
    if (!duplicate) {
      Downloader.processes[queueName].tasks.push({
        url, path, notify, force, queue: Downloader.processes[queueName]
      })
    }

    // worker
    if (!process.promise) {
      process.promise = this.worker(process)
    }

    return process.promise
  }
}

module.exports = new Downloader()
