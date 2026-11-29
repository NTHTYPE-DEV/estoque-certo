"""API REST do Estoque Certo. O JWT recebido é repassado ao Supabase, que aplica RLS."""
import os
from decimal import Decimal, ROUND_CEILING
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="Estoque Certo API", version="1.0.0",
              description="Materiais, reposição automática, cotações e movimentações autenticadas.")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"],
                   allow_headers=["Authorization", "Content-Type"])
URL = os.getenv("SUPABASE_URL", "").rstrip("/")
KEY = os.getenv("SUPABASE_ANON_KEY", "")

def bearer(authorization: Annotated[str | None, Header()] = None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Entre na sua conta e envie o token de acesso.")
    return authorization[7:].strip()

async def db(method: str, route: str, jwt: str, *, params: dict | None = None,
             body: object | None = None):
    if not URL or not KEY:
        raise HTTPException(503, "Banco não configurado.")
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.request(method, URL + "/rest/v1/" + route,
                params=params, json=body,
                headers={"apikey": KEY, "Authorization": "Bearer " + jwt,
                         "Content-Type": "application/json"})
    except httpx.RequestError:
        raise HTTPException(503, "Banco indisponível.")
    if resp.status_code >= 400:
        try:
            msg = resp.json().get("message", "Operação recusada.")
        except (ValueError, AttributeError):
            msg = "Operação recusada."
        raise HTTPException(401 if resp.status_code in (401, 403) else
                            422 if resp.status_code in (400, 409) else resp.status_code, msg)
    return resp.json() if resp.content else None

class Material(BaseModel):
    code: str = Field(default="", max_length=80)
    name: str = Field(min_length=1, max_length=150)
    unit: str = Field(min_length=1, max_length=40)
    description: str = ""
    category: str = ""
    minimum: Decimal = Field(default=Decimal("0"), ge=0)
    location: str = ""

class Importado(Material):
    code: str = Field(min_length=1, max_length=80)
    saldo_inicial: Decimal = Field(default=Decimal("0"), ge=0)

class Importacao(BaseModel):
    materiais: list[Importado] = Field(min_length=1, max_length=100)

class Fornecedor(BaseModel):
    name: str = Field(min_length=1)
    contact: str = ""
    phone: str = ""
    email: str = ""

class Cotacao(BaseModel):
    material_id: UUID
    supplier_id: UUID
    package_description: str = ""
    quantity: Decimal = Field(gt=0)
    price: Decimal = Field(ge=0)

class Movimentacao(BaseModel):
    material_id: UUID
    kind: Literal["entrada", "saída"]
    quantity: Decimal = Field(gt=0, decimal_places=3)
    responsible: str = Field(min_length=1)
    note: str = ""

@app.get("/health")
def health():
    return {"status": "online", "servico": "estoque-certo-api"}

@app.get("/materiais")
async def materiais(jwt: Annotated[str, Depends(bearer)]):
    return await db("GET", "materials", jwt, params={"select": "*", "order": "name.asc", "limit": "1000"})

@app.post("/materiais", status_code=201)
async def cadastrar_material(data: Material, jwt: Annotated[str, Depends(bearer)]):
    await db("POST", "materials", jwt, body=data.model_dump(mode="json"))
    return {"mensagem": "Material cadastrado. Informe o saldo por entrada."}

@app.post("/materiais/importacao")
async def importar(data: Importacao, jwt: Annotated[str, Depends(bearer)]):
    """Até 100 materiais por chamada; erros são informados por código."""
    feitos, erros = [], []
    for m in data.materiais:
        try:
            await db("POST", "materials", jwt,
                     body=m.model_dump(mode="json", exclude={"saldo_inicial"}))
            encontrados = await db("GET", "materials", jwt,
                                   params={"code": "eq." + m.code, "select": "id", "limit": "1"})
            if m.saldo_inicial > 0 and encontrados:
                await db("POST", "rpc/registrar_movimentacao", jwt,
                         body={"p_material": encontrados[0]["id"], "p_kind": "entrada",
                               "p_quantity": str(m.saldo_inicial), "p_responsible": "Importação",
                               "p_note": "Saldo inicial importado"})
            feitos.append(m.code)
        except HTTPException as e:
            erros.append({"codigo": m.code, "motivo": e.detail})
    return {"importados": feitos, "erros": erros,
            "aviso": "Se o saldo inicial falhar, confira o material cadastrado antes de repetir."}

@app.get("/reposicao")
async def reposicao(jwt: Annotated[str, Depends(bearer)]):
    rows = await materiais(jwt)
    result = []
    for m in rows:
        saldo, minimo = Decimal(str(m["quantity"])), Decimal(str(m["minimum"]))
        if minimo > 0 and saldo < minimo:
            result.append({"material_id": m["id"], "codigo": m["code"], "nome": m["name"],
                           "unidade": m["unit"], "saldo": str(saldo), "minimo": str(minimo),
                           "sugestao": str(minimo - saldo),
                           "prioridade": "urgente" if saldo <= minimo * Decimal(".25") else "atencao"})
    result.sort(key=lambda m: Decimal(m["saldo"]) / Decimal(m["minimo"]))
    return {"total": len(result), "materiais": result}

@app.get("/fornecedores")
async def fornecedores(jwt: Annotated[str, Depends(bearer)]):
    return await db("GET", "suppliers", jwt, params={"select": "*", "order": "name.asc"})

@app.post("/fornecedores", status_code=201)
async def cadastrar_fornecedor(data: Fornecedor, jwt: Annotated[str, Depends(bearer)]):
    await db("POST", "suppliers", jwt, body=data.model_dump(mode="json"))
    return {"mensagem": "Fornecedor cadastrado."}

@app.post("/cotacoes", status_code=201)
async def cadastrar_cotacao(data: Cotacao, jwt: Annotated[str, Depends(bearer)]):
    await db("POST", "offers", jwt, body=data.model_dump(mode="json"))
    return {"mensagem": "Cotação cadastrada."}

@app.get("/cotacoes/{material_id}")
async def comparar(material_id: UUID, jwt: Annotated[str, Depends(bearer)],
                   quantidade: Annotated[Decimal | None, Query(gt=0)] = None):
    material = await db("GET", "materials", jwt,
                        params={"id": "eq." + str(material_id), "select": "id,name,unit", "limit": "1"})
    if not material:
        raise HTTPException(404, "Material não encontrado.")
    offers = await db("GET", "offers", jwt,
                      params={"material_id": "eq." + str(material_id), "select": "*"})
    rows = []
    for o in offers:
        qtd, preco = Decimal(str(o["quantity"])), Decimal(str(o["price"]))
        if qtd <= 0:
            continue
        entry = {**o, "preco_por_unidade": str((preco / qtd).quantize(Decimal(".0001")))}
        if quantidade is not None:
            pacotes = int((quantidade / qtd).to_integral_value(rounding=ROUND_CEILING))
            entry.update({"pacotes_para_comprar": pacotes, "desembolso": str(preco * pacotes)})
        rows.append(entry)
    rows.sort(key=lambda r: Decimal(r["preco_por_unidade"]))
    return {"material": material[0], "total": len(rows), "cotacoes": rows,
            "aviso": "Preços manuais; frete, impostos, prazo e disponibilidade não incluídos."}

@app.get("/movimentacoes")
async def historico(jwt: Annotated[str, Depends(bearer)]):
    return await db("GET", "movements", jwt,
                    params={"select": "*", "order": "created_at.desc", "limit": "500"})

@app.post("/movimentacoes", status_code=201)
async def movimentar(data: Movimentacao, jwt: Annotated[str, Depends(bearer)]):
    await db("POST", "rpc/registrar_movimentacao", jwt,
             body={"p_material": str(data.material_id), "p_kind": data.kind,
                   "p_quantity": str(data.quantity), "p_responsible": data.responsible,
                   "p_note": data.note})
    return {"mensagem": "Movimentação registrada; saldo e alertas atualizados."}
