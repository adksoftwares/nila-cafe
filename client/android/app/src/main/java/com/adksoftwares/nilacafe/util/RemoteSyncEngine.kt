package com.adksoftwares.nilacafe.util

import android.content.Context
import android.os.Build
import android.provider.Settings
import com.google.gson.Gson
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

data class RemoteCommandItem(
    val id: String,
    val action: String,
    val shop_name: String,
    val bill_number: String? = null,
    val notes: String? = null,
    val created_at: String? = null,
    val payload: String? = null
)

data class RemotePendingResponse(
    val success: Boolean,
    val count: Int = 0,
    val commands: List<RemoteCommandItem> = emptyList()
)

data class OnlineAuthUser(
    val id: String?,
    val name: String?,
    val email: String?,
    val role: String?,
    val shop_id: String?
)

data class OnlineAuthResponse(
    val token: String?,
    val user: OnlineAuthUser?,
    val error: String?
)

data class OnlineShopInfo(
    val id: String?,
    val name: String?,
    val phone: String?,
    val address: String?
)

data class OnlineShopResponse(
    val shop: OnlineShopInfo?
)

data class OnlineProductDto(
    val id: String?,
    val code: String?,
    val name: String?,
    val category: String?,
    val takeaway_price: Double?,
    val normal_price: Double?,
    val stock: Int?,
    val active: Boolean?
)

data class OnlineProductsResponse(
    val success: Boolean = false,
    val count: Int = 0,
    val products: List<OnlineProductDto> = emptyList()
)

sealed class OnlineAuthResult {
    data class Success(
        val username: String,
        val token: String,
        val shopName: String,
        val address: String,
        val phone: String,
        val role: String
    ) : OnlineAuthResult()
    data class Failure(val message: String) : OnlineAuthResult()
}

object RemoteSyncEngine {
    private val client = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .build()
    private val gson = Gson()

    fun getDeviceId(context: Context): String {
        return try {
            Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID) ?: Build.MODEL ?: "dev"
        } catch (e: Exception) {
            Build.MODEL ?: "unknown_device"
        }
    }

    suspend fun authenticateOnline(
        serverBaseUrl: String,
        usernameOrEmail: String,
        password: String
    ): OnlineAuthResult = withContext(Dispatchers.IO) {
        val cleanUrl = serverBaseUrl.trim().trimEnd('/')
        try {
            val jsonPayload = gson.toJson(mapOf("email" to usernameOrEmail.trim(), "password" to password.trim()))
            val body = jsonPayload.toRequestBody("application/json".toMediaType())
            val req = Request.Builder()
                .url("$cleanUrl/auth/login")
                .post(body)
                .build()

            val resp = client.newCall(req).execute()
            val respBody = resp.body?.string() ?: ""
            if (!resp.isSuccessful) {
                val errData = try { gson.fromJson(respBody, OnlineAuthResponse::class.java) } catch (e: Exception) { null }
                val msg = errData?.error ?: "Invalid credentials or login rejected by server."
                return@withContext OnlineAuthResult.Failure(msg)
            }

            val authData = gson.fromJson(respBody, OnlineAuthResponse::class.java)
            val token = authData.token ?: return@withContext OnlineAuthResult.Failure("Missing auth token")
            var sName = authData.user?.name ?: "Nila Cafe"
            var sAddress = ""
            var sPhone = ""

            // Attempt to fetch detailed shop settings
            try {
                val shopReq = Request.Builder()
                    .url("$cleanUrl/shops/settings")
                    .header("Authorization", "Bearer $token")
                    .get()
                    .build()
                val shopResp = client.newCall(shopReq).execute()
                if (shopResp.isSuccessful) {
                    val sBody = shopResp.body?.string() ?: ""
                    val sData = gson.fromJson(sBody, OnlineShopResponse::class.java)
                    sData.shop?.let {
                        if (!it.name.isNullOrBlank()) sName = it.name
                        if (!it.address.isNullOrBlank()) sAddress = it.address
                        if (!it.phone.isNullOrBlank()) sPhone = it.phone
                    }
                }
            } catch (e: Exception) {
                // ignore
            }

            return@withContext OnlineAuthResult.Success(
                username = usernameOrEmail.trim(),
                token = token,
                shopName = sName,
                address = sAddress,
                phone = sPhone,
                role = authData.user?.role ?: "owner"
            )
        } catch (e: Exception) {
            return@withContext OnlineAuthResult.Failure(e.localizedMessage ?: "Could not connect to server.")
        }
    }

    suspend fun fetchProductsOnline(
        serverBaseUrl: String,
        shopName: String? = null
    ): List<OnlineProductDto>? = withContext(Dispatchers.IO) {
        if (serverBaseUrl.isBlank()) return@withContext null
        val cleanUrl = serverBaseUrl.trim().trimEnd('/')
        try {
            val queryParam = if (!shopName.isNullOrBlank()) "?shop_name=${URLEncoder.encode(shopName, "UTF-8")}" else ""
            val req = Request.Builder()
                .url("$cleanUrl/products/sync$queryParam")
                .get()
                .build()
            val resp = client.newCall(req).execute()
            if (!resp.isSuccessful) return@withContext null
            val body = resp.body?.string() ?: return@withContext null
            val data = gson.fromJson(body, OnlineProductsResponse::class.java)
            return@withContext data.products
        } catch (e: Exception) {
            null
        }
    }

    suspend fun checkAndExecuteRemoteCommands(
        context: Context,
        serverBaseUrl: String,
        shopName: String,
        onClearAllBills: () -> Unit,
        onDeleteBill: (String) -> Unit,
        onCreateAccount: ((username: String, password: String, shopName: String, address: String, phone: String) -> Unit)? = null,
        onSyncProducts: (() -> Unit)? = null
    ): Int = withContext(Dispatchers.IO) {
        if (serverBaseUrl.isBlank()) return@withContext 0

        val deviceId = getDeviceId(context)
        val cleanUrl = serverBaseUrl.trim().trimEnd('/')
        var executedCount = 0

        try {
            val endpoint = "$cleanUrl/remote-actions/pending?shop_name=${URLEncoder.encode(shopName, "UTF-8")}&device_id=${URLEncoder.encode(deviceId, "UTF-8")}"
            val request = Request.Builder().url(endpoint).get().build()
            val response = client.newCall(request).execute()

            if (!response.isSuccessful) return@withContext 0

            val body = response.body?.string() ?: return@withContext 0
            val data = gson.fromJson(body, RemotePendingResponse::class.java)

            for (cmd in data.commands) {
                when (cmd.action) {
                    "CLEAR_ALL_BILLS" -> {
                        withContext(Dispatchers.Main) {
                            onClearAllBills()
                        }
                        executedCount++
                        sendAck(cleanUrl, cmd.id, deviceId, shopName)
                    }
                    "DELETE_BILL" -> {
                        cmd.bill_number?.let { bNo ->
                            withContext(Dispatchers.Main) {
                                onDeleteBill(bNo)
                            }
                            executedCount++
                            sendAck(cleanUrl, cmd.id, deviceId, shopName)
                        }
                    }
                    "SYNC_PRODUCTS" -> {
                        if (onSyncProducts != null) {
                            withContext(Dispatchers.Main) {
                                onSyncProducts()
                            }
                        }
                        executedCount++
                        sendAck(cleanUrl, cmd.id, deviceId, shopName)
                    }
                    "CREATE_ACCOUNT" -> {
                        if (onCreateAccount != null && cmd.payload != null) {
                            try {
                                val dataMap = gson.fromJson(cmd.payload, Map::class.java) as? Map<*, *>
                                if (dataMap != null) {
                                    val u = dataMap["username"]?.toString() ?: ""
                                    val p = dataMap["password"]?.toString() ?: ""
                                    val s = dataMap["shopName"]?.toString() ?: cmd.shop_name
                                    val a = dataMap["address"]?.toString() ?: ""
                                    val ph = dataMap["phone"]?.toString() ?: ""
                                    if (u.isNotBlank() && p.isNotBlank()) {
                                        withContext(Dispatchers.Main) {
                                            onCreateAccount(u, p, s, a, ph)
                                        }
                                        executedCount++
                                        sendAck(cleanUrl, cmd.id, deviceId, shopName)
                                    }
                                }
                            } catch (e: Exception) {
                                // ignore parse error
                            }
                        }
                    }
                }
            }
        } catch (e: Exception) {
            // Offline or server unreachable - silent fail
        }

        executedCount
    }

    private fun sendAck(serverBaseUrl: String, commandId: String, deviceId: String, shopName: String) {
        try {
            val json = """{"command_id":"$commandId","device_id":"$deviceId","shop_name":"$shopName"}"""
            val body = json.toRequestBody("application/json".toMediaType())
            val request = Request.Builder()
                .url("$serverBaseUrl/remote-actions/ack")
                .post(body)
                .build()
            client.newCall(request).execute().close()
        } catch (e: Exception) {
            // ignore
        }
    }
}
