<template>
  <emailScroll ref="trashScroll"
               :cancel-success="cancelStar"
               :star-success="addStar"
               :getEmailList="getEmailList"
               :emailDelete="emailPermanentDelete"
               :restore-email="restoreEmails"
               delete-confirm="permanentDeleteConfirm"
               :star-add="starAdd"
               show-status
               actionLeft="4px"
               :star-cancel="starCancel"
               :highlight-text="trashStore.searchParams.text"
               @jump="jumpContent"
               :type="'trash'"
  >
    <template #first>
      <Icon v-if="hasSelection" class="icon" icon="mdi:restore" width="20" height="20" @click="restoreSelected"/>
    </template>
  </emailScroll>
</template>

<script setup>
import {useAccountStore} from "@/store/account.js";
import {useEmailStore} from "@/store/email.js";
import {useTrashStore} from "@/store/trash.js";
import emailScroll from "@/components/email-scroll/index.vue"
import {emailList, emailRestore, emailPermanentDelete} from "@/request/email.js";
import {starAdd, starCancel} from "@/request/star.js";
import {Icon} from "@iconify/vue";
import {ElMessage} from "element-plus";
import {useI18n} from "vue-i18n";
import {computed, defineOptions, ref, watch} from "vue";
import router from "@/router/index.js";

defineOptions({
  name: 'trash'
})

const {t} = useI18n()
const emailStore = useEmailStore();
const trashStore = useTrashStore();
const accountStore = useAccountStore();
const trashScroll = ref({})

// 勾选了邮件时才显示恢复按钮
const hasSelection = computed(() => trashScroll.value?.emailList?.some(e => e.checked))

watch(() => accountStore.currentAccountId, () => {
  trashScroll.value.refreshList();
})

watch(
  () => trashStore.searchParams,
  () => {
    trashScroll.value.refreshList()
  },
  {deep: true}
)

function jumpContent(email) {
  emailStore.contentData.email = emailStore.toContentEmail(email)
  emailStore.contentData.delType = 'trash'
  emailStore.contentData.showStar = true
  emailStore.contentData.showReply = false
  router.push({name: 'content', params: {mailbox: 'trash'}})
}

function addStar(email) {
  emailStore.starScroll?.addItem(email)
}

function cancelStar(email) {
  emailStore.starScroll?.deleteEmail([email.emailId])
}

function getEmailList(emailId, size) {
  const accountId =  accountStore.currentAccountId;
  const allReceive = accountStore.currentAccount.allReceive;
  // type=2：收件和已发送的已删邮件都要
  return emailStore.fetchList(full =>
    emailList(accountId, allReceive, emailId, 0, size, 2, full, trashStore.searchParams)
  ).then(data => {
    data.latestEmail.reqAccountId = accountId;
    data.latestEmail.allReceive = allReceive;
    return data;
  })
}

function restoreSelected() {
  const ids = trashScroll.value?.getSelectedMailsIds?.() || []
  if (ids.length) {
    restoreEmails(ids)
  }
}

function restoreEmails(emailIds) {
  const ids = Array.isArray(emailIds) ? emailIds : [emailIds]
  return emailRestore(ids.join(',')).then(() => {
    ElMessage({
      message: t('restoreSuccessMsg'),
      type: 'success',
      plain: true,
    })
    // 让各列表把恢复的邮件从当前列表里移除（回收站里消失）
    emailStore.deleteIds = ids
  })
}

</script>

<style scoped>
.icon {
  cursor: pointer;
}
</style>
