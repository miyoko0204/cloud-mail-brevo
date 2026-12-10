import { defineStore } from 'pinia'

export const useTrashStore = defineStore('trash', {
    state: () => ({
        deleteId: 0,
        searchParams: {
            text: '',
            type: 'subject',
            startDate: '',
            endDate: '',
            // 回收站只查逻辑删除的邮件
            del: 1,
        },
    }),
    actions: {
        setSearchParams(params) {
            this.searchParams = {
                ...this.searchParams,
                ...params,
            }
        },
    },
})
