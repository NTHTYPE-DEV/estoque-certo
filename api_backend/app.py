"""API do Estoque Certo. Todas as consultas usam o JWT do usuário e o RLS do Supabase."""
import os
from decimal import Decimal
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


def token(authorization: Annotated[str | None, Header()] = None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Faça login e envie Authorization: Bearer <access_token>.")
    return authorization[7:].strip()


async def database(method: str, path: str, bearer: str, *, params: dict | None = None,
                   body: object | None = None) -> object:
    if not URL or not KEY:
        raise HTTPException(503, "Banco não configurado.")
    headers = {"apikey": KEY, "Authorization": f"Bearer {bearer}",
               "Content-Type": "application/json"}
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.request(method, URL + "/rest/v1/" + path,
                                            headers=headers, params=params, json=body)
    except httpx.RequestError:
        raise HTTPException(503, "Banco indisponível no momento.")
    if response.status_code >= 400:
        details = response.json() if response.headers.get("content-type", "").startswith("application/json") else {}
        message = details.get("message", "Operação recusada.") if isinstance(details, dict) else "Operação recusada."
        raise HTTPException(401 if response.status_code in (401, 403) else
                            422 if response.status_code in (400, 409) else response.status_code, message)
    return response.json() if response.content else None


class MaterialNovo(BaseModel):
    code: str = Field(default="", max_length=80)
    name: str = Field(min_length=1, max_length=150)
    description: str = ""
    category: str = ""
    unit: str = Field(min_length=1, max_length=40)
    minimum: Decimal = Field(default=Decimal("0"), ge=0)
    location: str = ""


class MaterialImportado(MaterialNovo):
    code: str = Field(min_length=1, max_length=80)
    saldo_inicial: Decimal = Field(default=Decimal("0"), ge=0)


class Importacao(BaseModel):
    materiais: list[MaterialImportado] = Field(min_length=1, max_length=100)


class FornecedorNovo(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    contact: str = ""
    phone: str = ""
    email: str = ""


class CotacaoNova(BaseModel):
    material_id: UUID
    supplier_id: UUID
    package_description: str = ""
    quantity: Decimal = Field(gt=0)
    price: Decimal = Field(ge=0)


class MovimentacaoNova(BaseModel):
    material_id: UUID
    kind: Literal["entrada", "saída"]
    quantity: Decimal = Field(gt=0, decimal_places=3)
    responsible: str = Field(min_length=1)
    note: str = ""


def plain(model: BaseModel) -> dict:
    return model.model_dump(mode="json")


@app.get("/health")
def health():
    return {"status": "online", "servico": "estoque-certo-api"}


@app.get("/materiais")
async def materiais(auth: Annotated[str, Depends(token)]):
    return await database("GET", "materials", auth, params={"select": "*", "order": "name.asc", "limit": "1000"})


@app.post("/materiais", status_code=201)
async def criar_material(data: MaterialNovo, auth: Annotated[str, Depends(token)]):
    await database("POST", "materials", auth, body=plain(data))
    return {"mensagem": "Material cadastrado. Registre a entrada para informar o saldo."}


@app.post("/materiais/importacao")
async def importar(data: Importacao, auth: Annotated[str, Depends(token)]):
    """Importação em lote: códigos únicos permitem repetir somente os itens que falharam."""
    feitos, erros = [], []
    for item in data.materiais:
        try:
            await database("POST", "materials", auth, body=item.model_dump(mode="json", exclude={"saldo_inicial"}))
            itens = await database("GET", "materials", auth,
                                   params={"code": "eq." + item.code, "select": "id", "limit": "1"})
            if item.saldo_inicial > 0 and itens:
                await database("POST", "rpc/registrar_movimentacao", auth, body={
                    "p_material": itens[0]["id"], "p_kind": "entrada",
                    "p_quantity": str(item.saldo_inicial), "p_responsible": "Importação",
                    "p_note": "Saldo inicial importado"})
            feitos.append(item.code)
        except HTTPException as exc:
            erros.append({"codigo": item.code, "motivo": exc.detail})
    return {"importados": feitos, "erros": erros,
            "aviso": "Se houver erro no saldo inicial, confira o material cadastrado antes de tentar novamente."}


@app.get("/reposicao")
async def reposicao(auth: Annotated[str, Depends(token)]):
    rows = await materiais(auth)
    faltas = []
    for m in rows:
        atual, minimo = Decimal(str(m["quantity"])), Decimal(str(m["minimum"]))
        if minimo > 0 and atual < minimo:
            faltas.append({"material_id": m["id"], "codigo": m["code"], "nome": m["name"],
                           "unidade": m["unit"], "saldo": str(atual), "minimo": str(minimo),
                           "sugestao": str(minimo - atual),
                           "prioridade": "urgente" if atual <= minimo * Decimal(".25") else "atencao"})
    faltas.sort(key=lambda x: Decimal(x["saldo"]) / Decimal(x["minimo"]))
    return {"total": len(faltas), "materiais": faltas}


@app.get("/fornecedores")
async def fornecedores(auth: Annotated[str, Depends(token)]):
    return await database("GET", "suppliers", auth, params={"select": "*", "order": "name.asc"})


@app.post("/fornecedores", status_code=201)
async def criar_fornecedor(data: FornecedorNovo, auth: Annotated[str, Depends(token)]):
    await database("POST", "suppliers", auth, body=plain(data))
    return {"mensagem": "Fornecedor cadastrado."}


@app.post("/cotacoes", status_code=201)
async def criar_cotacao(data: CotacaoNova, auth: Annotated[str, Depends(token)]):
    await database("POST", "offers", auth, body=plain(data))
    return {"mensagem": "Cotação cadastrada."}


@app.get("/cotacoes/{material_id}")
async def cotacoes(material_id: UUID, auth: Annotated[str, Depends(token)],
                   quantidade: Annotated[Decimal | None, Query(gt=0)] = None):
    items = await database("GET", "materials", auth,
                           params={"id": "eq." + str(material_id), "select": "id,name,unit", "limit": "1"})
    if not items:
        raise HTTPException(404, "Material não encontrado.")
    rows = await database("GET", "offers", auth,
                          params={"material_id": "eq." + str(material_id), "select": "*"})
    result = []
    for o in rows:
        q, price = Decimal(str(o["quantity"])), Decimal(str(o["price"]))
        if q <= 0:
            continue
        entry = {**o, "preco_por_unidade": str((price / q).quantize(Decimal(".0001")))}
        if quantidade is not None:
            pacotes = int((quantidade / q).to_integral_value(rounding="ROUND_CEILING"))
            entry.update({"pacotes_para_comprar": pacotes, "desembolso": str(price * pacotes)})
        result.append(entry)
    result.sort(key=lambda x: Decimal(x["preco_por_unidade"]))
    return {"material": items[0], "total": len(result), "cotacoes": result,
            "aviso": "Preços manuais; frete, impostos, prazo e disponibilidade não incluídos."}


@app.get("/movimentacoes")
async def movimentacoes(auth: Annotated[str, Depends(token)]):
    return await database("GET", "movements", auth,
                          params={"select": "*", "order": "created_at.desc", "limit": "500"})


@app.post("/movimentacoes", status_code=201)
async def movimentar(data: MovimentacaoNova, auth: Annotated[str, Depends(token)]):
    await database("POST", "rpc/registrar_movimentacao", auth, body={
        "p_material": str(data.material_id), "p_kind": data.kind,
        "p_quantity": str(data.quantity), "p_responsible": data.responsible,
        "p_note": data.note})
    return {"mensagem": "Movimentação registrada; saldo e alertas de reposição atualizados."}
