import http from '@/axios/index.js'

export function createCodeLink(email) {
    return http.post('/code-link', {email})
}
