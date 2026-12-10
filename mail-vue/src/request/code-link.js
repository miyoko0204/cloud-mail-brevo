import http from '@/axios/index.js'

export function createCodeLink(email) {
    return http.post('/code-link', {email})
}

export function listCodeLinks() {
    return http.get('/code-link/list')
}
