const fs = require('fs')
const http = require('https')
const path = require('path')
const stream = require('stream')
const shared = require('./shared.js')
const i18n = require('./i18n.js')

// parallel downloads per queue
const workers = 5

// ms between request starts per queue, scryfall allows ten per second
const pacing = 150

// attempts after the first one, doubles the wait each time
const retries = 3
const backoff = 1000

class Downloader {
  static processes = {}

  notifier (info) {
    const small = info.downloaded > 0 && `${shared.unit(info.downloaded)} of ${shared.unit(info.size)}`
    shared.popup(i18n.t('popup.downloading'), path.basename(info.file), small, info.percent)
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

          const err = new Error(`Request for ${info.url} failed with status ${response.statusCode}`)
          err.status = response.statusCode
          err.retryAfter = parseInt(response.headers['retry-after'], 10)
          settle(err)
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
        const err = new Error('Request timed out')
        err.retryable = true
        request.destroy(err)
      })

      request.on('error', (err) => {
        err.retryable = true
        settle(err)
      })

      notify(info)
    })
  }

  async worker (process) {
    while (process.tasks[0]) {
      const current = process.tasks.shift()
      const key = `${current.url}\n${current.path}`

      // two workers must never write the same file at once
      if (process.running.has(key)) continue
      process.running.add(key)

      try {
        // spread the request starts, parallel workers alone would hammer the api
        const wait = process.next - Date.now()
        process.next = Math.max(Date.now(), process.next) + pacing
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))

        await this.attempt(current)
      } catch (err) {
        // a single failure must not stop the queue or leave process.promise rejected.
        // a missing translation is expected and handled by the english fallback
        if (err.status !== 404) process.failed += 1
        console.log(`Download of ${current.url} failed: ${err.message}`)
      } finally {
        process.running.delete(key)
      }
    }
  }

  async attempt (task) {
    for (let tries = 0; ; tries++) {
      try {
        return await this.fetch(task.url, task.path, task.notify, task.force, task.queue)
      } catch (err) {
        const transient = err.retryable || err.status === 429 || err.status >= 500 || err.code === 'ERR_STREAM_PREMATURE_CLOSE'
        if (!transient || tries >= retries) throw err

        // scryfall asks for a pause on 429, otherwise back off exponentially
        const delay = Math.max(backoff * Math.pow(2, tries), (err.retryAfter || 0) * 1000)
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
  }

  // keep up to workers busy, tasks arrive one by one while a drain is running
  pump (process) {
    while (process.active < workers && process.tasks[0]) {
      process.active += 1

      this.worker(process)
        .catch((err) => console.log(`Download worker stopped: ${err.message}`))
        .finally(() => {
          process.active -= 1
          this.pump(process)
        })
    }

    if (process.active > 0 || process.tasks[0]) return

    // nothing queued and nothing running, so the drain is done
    const resolve = process.resolve
    process.promise = null
    process.resolve = null

    // a missing image falls back to the card back, so say that something is missing
    if (process.failed > 0) {
      shared.popup(i18n.t('popup.downloading'), i18n.t('popup.failed', process.failed), i18n.t('popup.retry'), 100)
      process.failed = 0
    }

    if (resolve) resolve()
  }

  async queue (url, path, notify, force, queueName) {
    // initialize empty process list by name
    if (!Downloader.processes[queueName]) {
      Downloader.processes[queueName] = {
        tasks: [], running: new Set(), active: 0, promise: null, resolve: null, failed: 0, next: 0
      }
    }

    const process = Downloader.processes[queueName]

    // detect duplicate entries in queue and in flight
    const duplicate = process.running.has(`${url}\n${path}`) || process.tasks.find((task) => {
      return task.url === url && task.path === path && task.force === force
    })

    // add new task to the process list
    if (!duplicate) {
      Downloader.processes[queueName].tasks.push({
        url, path, notify, force, queue: Downloader.processes[queueName]
      })
    }

    // drain promise, resolved once nothing is queued or running anymore
    if (!process.promise) {
      process.promise = new Promise((resolve) => { process.resolve = resolve })
    }

    this.pump(process)

    return process.promise
  }
}

module.exports = new Downloader()
